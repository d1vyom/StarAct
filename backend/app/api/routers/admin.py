"""Admin operations â€” token-gated. Verification, fleet, and field-visit import."""

from fastapi import APIRouter, Depends, Header, HTTPException, UploadFile, BackgroundTasks, Query
from fastapi.responses import Response
from sqlmodel import Session, select,func
from sqlalchemy import update

from app.api.deps import require_admin
from app.api.serializers import partner_out, business_out, page_rows
from app.core.db import get_session
from app.models import Booking, Business, Order, RFQ, TransportPartner, AdminAudit,ImportJob,utcnow
from app.schemas import AdminOverview, ImportResult, TransportPartnerOut, OwnerAssignment,VerificationRequest,ReconciliationRequest
from app.services.spreadsheet import build_template,MAX_BYTES
from app.services.imports import run_import,recover_imports,job_out
from app.tasks import generate_business_embedding
from app.services.authorization import require_verified_business

router = APIRouter(prefix="/api/admin", tags=["admin"])

XLSX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@router.get("/overview", response_model=AdminOverview)
def admin_overview(
    _token: None = Depends(require_admin),
    session: Session = Depends(get_session),
) -> AdminOverview:
    def count(model,*conditions): return session.exec(select(func.count()).select_from(model).where(*conditions)).one()
    return AdminOverview(total_businesses=count(Business),verified=count(Business,Business.verification_state=='verified'),
        unverified=count(Business,Business.verification_state!='verified'),total_rfqs=count(RFQ),total_orders=count(Order),
        total_bookings=count(Booking),total_commission=float(session.exec(select(func.coalesce(func.sum(Booking.commission),0))).one()),
        total_transporters=count(TransportPartner),verified_transporters=count(TransportPartner,TransportPartner.verified==True))


@router.get("/import/template")
def import_template(_token: None = Depends(require_admin)) -> Response:
    """Blank two-sheet template. Contains headers only â€” no sample businesses."""
    return Response(
        content=build_template(),
        media_type=XLSX_MEDIA_TYPE,
        headers={
            "Content-Disposition": 'attachment; filename="staract-field-visit-template.xlsx"'
        },
    )


@router.post('/import',status_code=202)
async def import_rows(file:UploadFile,background:BackgroundTasks,_token:None=Depends(require_admin),session:Session=Depends(get_session)):
    if not (file.filename or '').lower().endswith(('.csv','.xlsx')): raise HTTPException(400,'Upload a CSV or XLSX document')
    data=bytearray()
    while chunk:=await file.read(65536):
        data.extend(chunk)
        if len(data)>MAX_BYTES: raise HTTPException(413,'Upload at most 5 MiB')
    if not data: raise HTTPException(400,'The file is empty')
    # Store no user-controlled path or filename metadata.
    row=ImportJob(filename='field.csv' if file.filename.lower().endswith('.csv') else 'field.xlsx',data=bytes(data))
    session.add(row);session.commit();session.refresh(row)
    background.add_task(run_import,row.id)
    return {'job_id':row.id}


@router.get('/import/{id}',dependencies=[Depends(require_admin)])
def import_status(id:int,session:Session=Depends(get_session)):
    recover_imports(session)
    row=session.get(ImportJob,id)
    if not row: raise HTTPException(404,'Import job not found')
    return job_out(row)


@router.post('/import/{id}/retry',status_code=202,dependencies=[Depends(require_admin)])
def retry_import(id:int,background:BackgroundTasks,session:Session=Depends(get_session)):
    row=session.exec(select(ImportJob).where(ImportJob.id==id).with_for_update()).first()
    if not row: raise HTTPException(404,'Import job not found')
    if row.status not in {'failed','interrupted'} or not row.data: raise HTTPException(409,'Upload a new file or wait for this import to finish')
    changed=session.execute(update(ImportJob).where(ImportJob.id==id,ImportJob.status==row.status).values(status='queued',started_at=None,error=None,created_at=utcnow()))
    if not changed.rowcount: session.rollback();raise HTTPException(409,'Import changed; refresh')
    session.commit();background.add_task(run_import,id)
    return {'job_id':id}


@router.get('/transport-partners',dependencies=[Depends(require_admin)])
def list_all_transporters(page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),session:Session=Depends(get_session)):
    return page_rows(session,select(TransportPartner).order_by(TransportPartner.name,TransportPartner.id),page,page_size,partner_out)


def verify_record(session,model,id,payload):
    row=session.exec(select(model).where(model.id==id).with_for_update()).first()
    if not row: raise HTTPException(404,'Record not found')
    if model is Business: row.verification_state='verified' if payload.verified else 'contacted'
    else: row.verified=payload.verified
    session.add(row);session.add(AdminAudit(action='verify',entity_type='business' if model is Business else 'transportpartner',entity_id=id,reason=payload.reason))
    session.commit();session.refresh(row);return row


@router.post('/businesses/{id}/verify',dependencies=[Depends(require_admin)])
def verify_business(id:int,payload:VerificationRequest,background:BackgroundTasks,session:Session=Depends(get_session)):
    row=verify_record(session,Business,id,payload)
    if payload.verified and row.type in {'supplier','both'}: background.add_task(generate_business_embedding,id)
    return business_out(row)


@router.post('/transport-partners/{id}/verify',dependencies=[Depends(require_admin)])
def verify_vehicle(id:int,payload:VerificationRequest,session:Session=Depends(get_session)):
    return partner_out(verify_record(session,TransportPartner,id,payload))


@router.get("/require-token")
def require_token(_token: None = Depends(require_admin)) -> dict:
    """Cheap probe the admin UI uses to validate a token before loading data."""
    return {"status": "ok"}


def assign_owner(session, model, entity_type, entity_id, payload):
    row = session.exec(select(model).where(model.id == entity_id).with_for_update()).first()
    if not row: raise HTTPException(404, 'Record not found')
    row.owner_id = payload.owner_id
    session.add(row)
    session.add(AdminAudit(action='assign_owner', entity_type=entity_type, entity_id=entity_id, reason=payload.reason))
    session.commit(); session.refresh(row)
    return row


@router.post('/businesses/{business_id}/owner', dependencies=[Depends(require_admin)])
def assign_business(business_id: int, payload: OwnerAssignment, session: Session = Depends(get_session)):
    return business_out(assign_owner(session, Business, 'business', business_id, payload))


@router.post('/transport-partners/{partner_id}/owner', dependencies=[Depends(require_admin)])
def assign_vehicle(partner_id: int, payload: OwnerAssignment, session: Session = Depends(get_session)):
    return partner_out(assign_owner(session, TransportPartner, 'transportpartner', partner_id, payload))


@router.get('/legacy',dependencies=[Depends(require_admin)])
def legacy(page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),session:Session=Depends(get_session)):
    def view(model): return page_rows(session,select(model).where(model.needs_review==True).order_by(model.id),page,page_size,lambda r:dict(id=r.id,status=r.status,needs_review=r.needs_review,**({'order_id':r.order_id,'fare':format(r.fare,'.2f')} if model is Booking else {'buyer_id':r.buyer_id,'supplier_id':r.supplier_id})))
    return dict(orders=view(Order),bookings=view(Booking))


@router.post('/legacy/{kind}/{id}',dependencies=[Depends(require_admin)])
def reconcile(kind:str,id:int,payload:ReconciliationRequest,session:Session=Depends(get_session)):
    if kind not in {'orders','bookings'}: raise HTTPException(404,'Record not found')
    model=Order if kind=='orders' else Booking
    initial=session.get(model,id)
    if not initial: raise HTTPException(404,'Record not found')
    order=session.exec(select(Order).where(Order.id==(initial.id if model is Order else initial.order_id)).with_for_update()).first()
    row=order if model is Order else session.exec(select(Booking).where(Booking.id==id).with_for_update()).first()
    if not row.needs_review: raise HTTPException(409,'This record is already reconciled')
    if model is Booking and payload.status not in {'cancelled','declined'}: raise HTTPException(422,'Retire an unresolved legacy booking; never infer pickup or delivery')
    if model is Order and payload.status in {'cancelled','declined'}:
        if session.exec(select(Booking.id).where(Booking.order_id==id, (Booking.picked_up_at.is_not(None)) | (Booking.status.in_(['picked_up','delivered'])))).first():
            raise HTTPException(409,'Recorded pickup or delivery requires a separate evidence review')
        jobs=session.exec(select(Booking).where(Booking.order_id==id,Booking.status.in_(['legacy_booked','requested','accepted'])).with_for_update()).all()
        for job in jobs:
            job.status='cancelled'
            session.add(job)
            session.add(AdminAudit(action='reconcile',entity_type='booking',entity_id=job.id,reason=payload.reason))
    if model is Order and payload.status in {'accepted','confirmed'}:
        buyer=session.get(Business,row.buyer_id);supplier=session.get(Business,row.supplier_id)
        require_verified_business(buyer,'buyer');require_verified_business(supplier,'supplier')
        if buyer.owner_id==supplier.owner_id: raise HTTPException(409,'Distinct business owners are required')
        if session.exec(select(Booking.id).where(Booking.order_id==id,Booking.status.in_(['legacy_booked','accepted','picked_up']))).first(): raise HTTPException(409,'Reconcile the existing delivery first')
    changed=session.execute(update(model).where(model.id==id,model.needs_review==True).values(status=payload.status,needs_review=False))
    if not changed.rowcount: session.rollback();raise HTTPException(409,'Record changed; refresh')
    session.add(AdminAudit(action='reconcile',entity_type='order' if model is Order else 'booking',entity_id=id,reason=payload.reason))
    session.commit();return {'id':id,'status':payload.status}


@router.get('/audit',dependencies=[Depends(require_admin)])
def audit(page:int=Query(1,ge=1),session:Session=Depends(get_session)):
    return page_rows(session,select(AdminAudit).order_by(AdminAudit.id.desc()),page,20,lambda r:r)
