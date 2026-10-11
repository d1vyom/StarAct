"""Admin operations â€” token-gated. Verification, fleet, and field-visit import."""

from fastapi import APIRouter, Depends, Header, HTTPException, UploadFile
from fastapi.responses import Response
from sqlmodel import Session, select

from app.api.deps import require_admin
from app.api.serializers import partner_out, business_out, page_rows
from app.core.db import get_session
from app.models import Booking, Business, Order, RFQ, TransportPartner, AdminAudit
from app.schemas import AdminOverview, ImportResult, TransportPartnerOut, OwnerAssignment
from app.services.spreadsheet import build_template, import_workbook

router = APIRouter(prefix="/api/admin", tags=["admin"])

XLSX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@router.get("/overview", response_model=AdminOverview)
def admin_overview(
    _token: None = Depends(require_admin),
    session: Session = Depends(get_session),
) -> AdminOverview:
    businesses = session.exec(select(Business)).all()
    partners = session.exec(select(TransportPartner)).all()
    bookings = session.exec(select(Booking)).all()
    return AdminOverview(
        total_businesses=len(businesses),
        verified=sum(1 for b in businesses if b.verification_state == "verified"),
        unverified=sum(1 for b in businesses if b.verification_state != "verified"),
        total_rfqs=len(session.exec(select(RFQ)).all()),
        total_orders=len(session.exec(select(Order)).all()),
        total_bookings=len(bookings),
        total_commission=round(sum(b.commission for b in bookings), 2),
        total_transporters=len(partners),
        verified_transporters=sum(1 for p in partners if p.verified),
    )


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


@router.post("/import", response_model=ImportResult)
async def import_rows(
    file: UploadFile,
    _token: None = Depends(require_admin),
    session: Session = Depends(get_session),
) -> ImportResult:
    """Upload the filled field-visit sheet (.xlsx or .csv). Idempotent on phone."""
    filename = file.filename or ""
    if not filename.lower().endswith((".xlsx", ".csv")):
        raise HTTPException(status_code=400, detail="Upload an .xlsx or .csv file")
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    result = import_workbook(session, data, filename)
    return ImportResult(**result)


@router.get("/transport-partners", response_model=list[TransportPartnerOut])
def list_all_transporters(
    _token: None = Depends(require_admin),
    session: Session = Depends(get_session),
) -> list[TransportPartnerOut]:
    rows = session.exec(select(TransportPartner).order_by(TransportPartner.name)).all()
    return [partner_out(p) for p in rows]


@router.post("/transport-partners/{partner_id}/verify", response_model=TransportPartnerOut)
def verify_transport_partner(
    partner_id: int,
    _token: None = Depends(require_admin),
    session: Session = Depends(get_session),
) -> TransportPartnerOut:
    """Only verified vehicles are bookable."""
    p = session.get(TransportPartner, partner_id)
    if not p:
        raise HTTPException(status_code=404, detail="Transport partner not found")
    p.verified = not p.verified
    session.add(p)
    session.commit()
    session.refresh(p)
    return partner_out(p)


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
