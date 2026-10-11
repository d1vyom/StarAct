"""Persisted bounded imports with one automatic retry for transient DB failures."""
import json
from datetime import timedelta
from sqlalchemy import update,or_
from sqlalchemy.exc import OperationalError
from sqlmodel import Session,select
from app.core.db import _get_engine
from app.models import ImportJob,AdminAudit,utcnow
from app.services.spreadsheet import import_workbook

LEASE=timedelta(minutes=5)


def recover_imports(session):
    cutoff=utcnow()-LEASE
    session.execute(update(ImportJob).where(ImportJob.status.in_(['queued','running']),or_(ImportJob.started_at<cutoff, (ImportJob.started_at.is_(None)) & (ImportJob.created_at<cutoff))).values(status='interrupted',error='Processing was interrupted. The team can retry.'))
    session.commit()


def job_out(job):
    return dict(job_id=job.id,status=job.status,attempts=job.attempts,result=json.loads(job.result) if job.result else None,error=job.error,can_retry=job.status in {'failed','interrupted'} and job.data is not None)


def run_import(job_id:int)->None:
    for attempt in range(2):
        with Session(_get_engine()) as session:
            row=session.exec(select(ImportJob).where(ImportJob.id==job_id).with_for_update()).first()
            if not row or row.status!='queued' or not row.data: return
            started=utcnow()
            changed=session.execute(update(ImportJob).where(ImportJob.id==job_id,ImportJob.status=='queued').values(status='running',started_at=started,attempts=ImportJob.attempts+1))
            if not changed.rowcount: session.rollback();return
            session.commit();session.refresh(row)
            try:
                result=import_workbook(session,row.data,row.filename)
                verified_ids=result.pop('_verified_suppliers',[])
                # This already runs outside the request; compute cheap local vectors in the same transaction.
                from app.models import Business
                from app.tasks import _supplier_text
                from app.services.embeddings import embed,serialize
                for id in set(verified_ids):
                    supplier=session.get(Business,id);supplier.embedding=serialize(embed(_supplier_text(supplier)));session.add(supplier)
                # Fence an interrupted/retried worker before committing any row writes.
                changed=session.execute(update(ImportJob).where(ImportJob.id==job_id,ImportJob.status=='running',ImportJob.started_at==started).values(status='succeeded',result=json.dumps(result),data=None,finished_at=utcnow(),error=None))
                if not changed.rowcount: session.rollback();return
                session.add(AdminAudit(action='import',entity_type='importjob',entity_id=job_id,reason='Completed field-visit import'))
                session.commit();return
            except OperationalError:
                session.rollback()
                if attempt==0:
                    session.execute(update(ImportJob).where(ImportJob.id==job_id,ImportJob.status=='running',ImportJob.started_at==started).values(status='queued'));session.commit();continue
                message='Database temporarily unavailable. Upload the file again after recovery.'
            except Exception:
                session.rollback();message='Could not process this document. Check the file format and 2000-row limit.'
            session.execute(update(ImportJob).where(ImportJob.id==job_id,ImportJob.status=='running',ImportJob.started_at==started).values(status='failed',error=message,data=None,finished_at=utcnow()))
            session.commit();return
