"""Private negotiation history. Additive and closed to the public Data API."""
from alembic import op
import sqlalchemy as sa

revision='c1011a000003'
down_revision='c1011a000002'
branch_labels=None
depends_on=None


def upgrade():
    op.create_table('inquiry',sa.Column('id',sa.Integer(),primary_key=True),
        sa.Column('post_id',sa.Integer(),sa.ForeignKey('rfq.id'),nullable=False),
        sa.Column('post_business_id',sa.Integer(),sa.ForeignKey('business.id'),nullable=False),
        sa.Column('responding_business_id',sa.Integer(),sa.ForeignKey('business.id'),nullable=False),
        sa.Column('created_at',sa.DateTime(),nullable=False),
        sa.UniqueConstraint('post_id','responding_business_id',name='uq_inquiry_post_responder'))
    for name in ['post_id','post_business_id','responding_business_id']:
        op.create_index('ix_inquiry_'+name,'inquiry',[name])
    op.create_table('message',sa.Column('id',sa.Integer(),primary_key=True),
        sa.Column('inquiry_id',sa.Integer(),sa.ForeignKey('inquiry.id'),nullable=False),
        sa.Column('author_business_id',sa.Integer(),sa.ForeignKey('business.id'),nullable=False),
        sa.Column('author_id',sa.Uuid(),nullable=False),sa.Column('body',sa.String(),nullable=False),
        sa.Column('proposed_amount',sa.Numeric(14,2),nullable=True),sa.Column('proposed_quantity',sa.String(),nullable=False),
        sa.Column('created_at',sa.DateTime(),nullable=False))
    op.create_index('ix_message_inquiry_id','message',['inquiry_id'])
    if op.get_bind().dialect.name == 'postgresql':
        for table in ['inquiry','message']:
            op.execute(sa.text(f'ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY'))
            op.execute(sa.text(f'REVOKE ALL ON TABLE public.{table} FROM PUBLIC'))
            for role in ['anon','authenticated']:
                if op.get_bind().scalar(sa.text('SELECT EXISTS (SELECT FROM pg_roles WHERE rolname=:role)'),{'role':role}):
                    op.execute(sa.text(f'REVOKE ALL ON TABLE public.{table} FROM {role}'))


def downgrade():
    raise RuntimeError('Negotiation history is preserved; use a reviewed forward migration')
