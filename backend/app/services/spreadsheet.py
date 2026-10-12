"""Bounded field-visit documents. Contact deduplication never grants ownership."""
import csv
from io import BytesIO, StringIO
from hashlib import sha256
from zipfile import ZipFile
from openpyxl import Workbook,load_workbook
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlmodel import select
from app.models import Business,TransportPartner
from app.schemas import BusinessCreate,TransportPartnerCreate
from app.services.phone import normalize_phone
from app.services.fares import VEHICLE_FARES

MAX_BYTES=5*1024*1024
MAX_ROWS=2000
MAX_COLUMNS=32
MAX_CELLS=(MAX_ROWS+1)*MAX_COLUMNS
BUSINESS_HEADERS=['name','type','category','description','address','phone','gst_number','verification_state','locality']
TRANSPORT_HEADERS=['name','phone','vehicle_type','service_area','verified']


def build_template():
    wb=Workbook();wb.active.title='Businesses';wb.active.append(BUSINESS_HEADERS)
    wb.create_sheet('Transporters').append(TRANSPORT_HEADERS)
    out=BytesIO();wb.save(out);return out.getvalue()


def document_rows(data,filename):
    if len(data)>MAX_BYTES: raise ValueError('File exceeds 5 MiB')
    rows=[]
    if filename.lower().endswith('.csv'):
        reader=csv.DictReader(StringIO(data.decode('utf-8-sig')))
        if not {'name','phone'}<=set(reader.fieldnames or []): raise ValueError('Required name and phone headers are missing')
        for n,row in enumerate(reader,2):
            rows.append(('transporter' if (row.get('kind') or row.get('type'))=='transporter' else 'business',n,row))
            if len(rows)>MAX_ROWS: raise ValueError('At most 2000 rows per import')
    else:
        with ZipFile(BytesIO(data)) as archive:
            entries=archive.infolist()
            if len(entries)>1000 or sum(e.file_size for e in entries)>32*1024*1024: raise ValueError('Workbook is too large when expanded')
        wb=load_workbook(BytesIO(data),read_only=True,data_only=True)
        try:
            if not {'Businesses','Transporters'}.intersection(wb.sheetnames): raise ValueError('Expected field-visit sheets are missing')
            physical_cells=0
            for sheet,kind in [('Businesses','business'),('Transporters','transporter')]:
                if sheet not in wb.sheetnames: continue
                worksheet=wb[sheet]
                height,width=worksheet.max_row,worksheet.max_column
                if not height or not width or height>MAX_ROWS+1 or width>MAX_COLUMNS:
                    raise ValueError('Workbook exceeds physical limits: 2001 rows and 32 columns per sheet; save a bounded worksheet')
                physical_cells+=height*width
                if physical_cells>MAX_CELLS: raise ValueError('Workbook exceeds physical cell budget')
                it=worksheet.iter_rows(max_row=height,max_col=width,values_only=True);headers=[str(v or '').strip() for v in next(it,())]
                if not {'name','phone'}<=set(headers): raise ValueError('Required name and phone headers are missing')
                for n,values in enumerate(it,2):
                    if not any(v is not None for v in values): continue
                    rows.append((kind,n,dict(zip(headers,values))))
                    if len(rows)>MAX_ROWS: raise ValueError('At most 2000 rows per import')
        finally: wb.close()
    return rows


def import_workbook(session,data,filename):
    rows=document_rows(data,filename) # Validate whole document/row bound before writes.
    result=dict(_verified_suppliers=[],businesses_created=0,businesses_updated=0,transporters_created=0,transporters_updated=0,errors=[])
    for kind,n,raw in rows:
        row={str(k):str(v or '').strip() for k,v in raw.items()}
        try:
            with session.begin_nested():
                if kind=='business':
                    payload=BusinessCreate(name=row.get('name',''),phone=row.get('phone',''),type=row.get('type','supplier'),category=row.get('category','general'),description=row.get('description',''),address=row.get('address',''),locality=row.get('locality') or 'Meerut',gst_number=row.get('gst_number',''))
                    model=Business;values=payload.model_dump();prefix='businesses'
                    values.update(source='import',verification_state='verified' if row.get('verification_state','').lower()=='verified' else 'unverified')
                    discriminator=payload.type
                else:
                    payload=TransportPartnerCreate(name=row.get('name',''),phone=row.get('phone',''),vehicle_type=row.get('vehicle_type','tempo'),service_area=row.get('service_area') or 'Meerut')
                    model=TransportPartner;values=payload.model_dump();prefix='transporters';discriminator=payload.vehicle_type
                    values.update(verified=row.get('verified','').lower() in {'true','yes','1','verified'},base_fare_per_km=VEHICLE_FARES[payload.vehicle_type])
                key=sha256(f'{kind}|{normalize_phone(payload.phone)}|{discriminator}|{payload.name.casefold()}'.encode()).hexdigest()
                existing=session.exec(select(model).where(model.import_key==key)).first()
                if existing is None:
                    # Bounded identity candidates; normalize legacy contact formatting in Python.
                    candidates=session.exec(select(model).where(func.lower(func.trim(model.name))==payload.name.lower()).limit(2001)).all()
                    if len(candidates)>2000: raise ValueError('Too many identity candidates')
                    existing=next((r for r in candidates if normalize_phone(r.phone)==normalize_phone(payload.phone) and (r.type if kind=='business' else r.vehicle_type)==discriminator),None)
                if existing and existing.owner_id: raise ValueError('Owned profile must be edited by its owner')
                target=existing or model()
                for k,v in values.items(): setattr(target,k,v)
                target.import_key=key;session.add(target);session.flush()
                outcome=prefix+('_updated' if existing else '_created')
            result[outcome]+=1
            if kind=='business' and target.type in {'supplier','both'} and target.verification_state=='verified': result['_verified_suppliers'].append(target.id)
        except (ValueError,KeyError,IntegrityError):
            result['errors'].append(f'{kind.title()} row {n}: invalid fields, owned profile or duplicate identity; review the source row.')
    return result
