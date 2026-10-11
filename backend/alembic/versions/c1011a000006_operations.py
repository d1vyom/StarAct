"""Persisted bounded imports and unique imported-contact identity keys."""
from alembic import op
import sqlalchemy as sa
revision='c1011a000006'
down_revision='c1011a000005'
branch_labels=None
depends_on=None


def upgrade():
    for table in ['business','transportpartner']:
        op.add_column(table,sa.Column('import_key',sa.String(),nullable=True))
        op.create_index('ix_'+table+'_import_key',table,['import_key'],unique=True)
    op.create_table('importjob',sa.Column('id',sa.Integer(),primary_key=True),sa.Column('filename',sa.String(),nullable=False),
        sa.Column('data',sa.LargeBinary(),nullable=True),sa.Column('status',sa.String(),nullable=False),sa.Column('attempts',sa.Integer(),nullable=False),
        sa.Column('result',sa.String(),nullable=True),sa.Column('error',sa.String(),nullable=True),sa.Column('created_at',sa.DateTime(),nullable=False),
        sa.Column('started_at',sa.DateTime(),nullable=True),sa.Column('finished_at',sa.DateTime(),nullable=True))
    op.create_index('ix_importjob_status','importjob',['status'])
    if op.get_bind().dialect.name=='postgresql':
        op.execute(sa.text('ALTER TABLE public.importjob ENABLE ROW LEVEL SECURITY'))
        op.execute(sa.text('REVOKE ALL ON TABLE public.importjob FROM PUBLIC'))
        for role in ['anon','authenticated']:
            if op.get_bind().scalar(sa.text('SELECT EXISTS (SELECT FROM pg_roles WHERE rolname=:role)'),{'role':role}):
                op.execute(sa.text(f'REVOKE ALL ON TABLE public.importjob FROM {role}'))


def downgrade():
    raise RuntimeError('Import and contact history are preserved; use a reviewed forward migration')
