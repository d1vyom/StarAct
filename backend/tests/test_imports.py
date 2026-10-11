from sqlmodel import select
from app.models import Business

HEADER=b'name,type,category,phone,locality,verification_state\n'
VALID=b'Field business,both,general,9876543210,Shastri Nagar,unverified\n'

def upload(client,headers,data=HEADER+VALID,name='field.csv'):
    return client.post('/api/admin/import',headers=headers,files={'file':(name,data)})

def test_upload_is_bounded_before_parse(client,admin_headers):
    assert upload(client,{},HEADER).status_code==401
    assert upload(client,admin_headers,HEADER+b' '*(5*1024*1024)).status_code==413

def test_job_roundtrip_idempotency_private_bytes_and_owner_protection(client,admin_headers,db,business,user_a):
    owner=business(user_a,name='Field business',type='both')
    r=upload(client,admin_headers);assert r.status_code==202,r.text
    job=client.get(f"/api/admin/import/{r.json()['job_id']}",headers=admin_headers).json()
    assert job['status']=='succeeded' and job['result']['errors']
    db.refresh(owner);assert owner.owner_id==user_a and owner.name=='Field business'
    data=HEADER+b'Imported business,both,general,9999999999,Shastri Nagar,unverified\n'+b'x,both,general,123,,unverified\n'+b'Second import,buyer,general,9888888888,Meerut,unverified\n'
    for _ in range(2):
        response=upload(client,admin_headers,data);assert response.status_code==202
        job=client.get(f"/api/admin/import/{response.json()['job_id']}",headers=admin_headers).json()
        assert job['status']=='succeeded' and len(job['result']['errors'])==1
        assert '9999999999' not in str(job) and 'data' not in job
    db.expire_all();rows=db.exec(select(Business).where(Business.source=='import')).all()
    assert len(rows)==2 and all(r.owner_id is None and r.verification_state=='unverified' for r in rows)
    from app.models import ImportJob
    assert all(j.data is None for j in db.exec(select(ImportJob)).all())

def test_invalid_documents_and_row_limit_are_controlled(client,admin_headers,db):
    for data,name in [(b'broken','broken.xlsx'),(b'wrong,headers\n1,2\n','headers.csv'),(HEADER+VALID*2001,'large.csv')]:
        r=upload(client,admin_headers,data,name);assert r.status_code==202,r.text
        j=client.get(f"/api/admin/import/{r.json()['job_id']}",headers=admin_headers).json()
        assert j['status']=='failed' and j['error']
    assert not db.exec(select(Business)).all()

def test_interrupted_jobs_require_explicit_retry_and_completed_replay_does_nothing(client,admin_headers,db):
    import app.models as models
    assert hasattr(models,'ImportJob')
    from app.services.imports import recover_imports,run_import
    from app.models import utcnow
    from datetime import timedelta
    job=models.ImportJob(filename='field.csv',data=HEADER+VALID,status='running',started_at=utcnow()-timedelta(minutes=6));db.add(job);db.commit();db.refresh(job)
    recover_imports(db);db.refresh(job);assert job.status=='interrupted'
    r=client.post(f'/api/admin/import/{job.id}/retry',headers=admin_headers);assert r.status_code==202
    db.expire_all();db.refresh(job);assert job.status=='succeeded' and job.data is None
    run_import(job.id);assert len(db.exec(select(Business)).all())==1
    assert client.post(f'/api/admin/import/{job.id}/retry',headers=admin_headers).status_code==409

def test_blank_template_roundtrip(client,admin_headers):
    r=client.get('/api/admin/import/template',headers=admin_headers);assert r.status_code==200
    j=upload(client,admin_headers,r.content,'blank.xlsx');assert j.status_code==202
    result=client.get(f"/api/admin/import/{j.json()['job_id']}",headers=admin_headers).json()
    assert result['status']=='succeeded' and result['result']['businesses_created']==0


def test_verified_import_builds_matching_vector_in_background(client,admin_headers,db):
    r=upload(client,admin_headers,HEADER+b'Verified import,supplier,general,9876543210,Meerut,verified\n');assert r.status_code==202
    db.expire_all();row=db.exec(select(Business)).one()
    assert row.embedding is not None and row.owner_id is None


def test_row_savepoint_survives_database_constraint_error(client,admin_headers,db):
    from sqlalchemy import event
    def invalid_row(session,*_):
        for row in session.new:
            if isinstance(row,Business) and row.name=='Invalid database row': row.name=None
    event.listen(db.__class__,'before_flush',invalid_row)
    try:
        data=HEADER+VALID+b'Invalid database row,supplier,general,9999999999,Meerut,unverified\n'+b'After constraint,supplier,general,9888888888,Meerut,unverified\n'
        r=upload(client,admin_headers,data);j=client.get(f"/api/admin/import/{r.json()['job_id']}",headers=admin_headers).json()
        assert j['status']=='succeeded' and len(j['result']['errors'])==1
        assert len(db.exec(select(Business)).all())==2
    finally: event.remove(db.__class__,'before_flush',invalid_row)


def test_transient_import_retries_at_most_once(client,admin_headers,db,monkeypatch):
    from sqlalchemy.exc import OperationalError
    from app.services import imports
    from app.models import ImportJob
    real=imports.import_workbook;calls=[]
    def fail_once(*args):
        calls.append(1)
        if len(calls)==1: raise OperationalError('temporary',{},Exception())
        return real(*args)
    monkeypatch.setattr(imports,'import_workbook',fail_once)
    r=upload(client,admin_headers);j=client.get(f"/api/admin/import/{r.json()['job_id']}",headers=admin_headers).json()
    assert j['status']=='succeeded' and j['attempts']==2 and len(calls)==2
    def fail_always(*args): calls.append(1);raise OperationalError('temporary',{},Exception())
    monkeypatch.setattr(imports,'import_workbook',fail_always);calls.clear()
    r=upload(client,admin_headers);j=client.get(f"/api/admin/import/{r.json()['job_id']}",headers=admin_headers).json()
    assert j['status']=='failed' and j['attempts']==2 and len(calls)==2
    db.expire_all();assert db.get(ImportJob,j['job_id']).data is None
