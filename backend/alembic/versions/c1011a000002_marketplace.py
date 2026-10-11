"""marketplace

Revision ID: c1011a000002
Revises: c1011a000001
Create Date: 2026-10-12 01:08:16.928175
"""

from alembic import op
import sqlalchemy as sa


revision = 'c1011a000002'
down_revision = 'c1011a000001'
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table('rfq') as batch:
        batch.add_column(sa.Column('business_id', sa.Integer(), nullable=True))
        batch.create_foreign_key('fk_rfq_business_id', 'business', ['business_id'], ['id'])
        batch.create_index('ix_rfq_business_id', ['business_id'])
        for name, default in [('kind','demand'),('title',''),('visibility','private'),('locality',''),('unit',''),('availability',''),('post_state','open')]:
            batch.add_column(sa.Column(name, sa.String(), nullable=False, server_default=default))
        batch.add_column(sa.Column('indicative_price', sa.Numeric(14,2), nullable=True))
        batch.add_column(sa.Column('matching_error', sa.String(), nullable=True))
        batch.add_column(sa.Column('matching_started_at', sa.DateTime(), nullable=True))
        batch.create_index('ix_rfq_public_kind_category', ['visibility','post_state','kind','category'])
    # Retain the original business relationship, never infer account ownership.
    op.execute(sa.text("UPDATE rfq SET business_id=buyer_id, title=substr(description,1,160)"))
    op.create_table('admissionwindow', sa.Column('id',sa.Integer(),primary_key=True),
        sa.Column('user_id',sa.Uuid(),nullable=False), sa.Column('action',sa.String(),nullable=False),
        sa.Column('window_start',sa.Integer(),nullable=False), sa.Column('count',sa.Integer(),nullable=False),
        sa.UniqueConstraint('user_id','action','window_start',name='uq_admission_window'))
    if op.get_bind().dialect.name == 'postgresql':
        op.execute(sa.text('ALTER TABLE public.admissionwindow ENABLE ROW LEVEL SECURITY'))
        op.execute(sa.text('REVOKE ALL ON TABLE public.admissionwindow FROM PUBLIC'))
        for role in ('anon','authenticated'):
            if op.get_bind().scalar(sa.text('SELECT EXISTS (SELECT FROM pg_roles WHERE rolname=:role)'), {'role':role}):
                op.execute(sa.text(f'REVOKE ALL ON TABLE public.admissionwindow FROM {role}'))


def downgrade() -> None:
    raise RuntimeError('Marketplace history is preserved; use a reviewed forward migration')
