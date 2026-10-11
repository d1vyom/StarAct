"""Agreed terms and one active order per demand/conversation; preserve history."""
from alembic import op
import sqlalchemy as sa
revision='c1011a000004'
down_revision='c1011a000003'
branch_labels=None
depends_on=None
ACTIVE="status NOT IN ('cancelled','declined','delivered')"


def upgrade():
    bind=op.get_bind()
    duplicates=bind.execute(sa.text(f'SELECT rfq_id FROM "order" WHERE {ACTIVE} GROUP BY rfq_id HAVING count(*)>1')).scalars().all()
    if duplicates:
        ids=[]
        for rfq_id in duplicates:
            ids.extend(bind.execute(sa.text(f'SELECT id FROM "order" WHERE rfq_id=:rfq_id AND {ACTIVE} ORDER BY id'),{'rfq_id':rfq_id}).scalars().all())
        raise RuntimeError(f'Reconcile duplicate active order IDs before migration: {sorted(ids)}')
    with op.batch_alter_table('order') as batch:
        batch.add_column(sa.Column('source_supply_id',sa.Integer(),nullable=True))
        batch.add_column(sa.Column('inquiry_id',sa.Integer(),nullable=True))
        batch.create_foreign_key('fk_order_source_supply','rfq',['source_supply_id'],['id'])
        batch.create_foreign_key('fk_order_inquiry','inquiry',['inquiry_id'],['id'])
        batch.add_column(sa.Column('agreed_amount',sa.Numeric(14,2),nullable=True))
        batch.add_column(sa.Column('agreed_quantity',sa.String(),nullable=False,server_default=''))
        batch.add_column(sa.Column('agreed_details',sa.String(),nullable=False,server_default=''))
        batch.create_index('ix_order_source_supply_id',['source_supply_id'])
        batch.create_index('uq_order_active_demand',['rfq_id'],unique=True,postgresql_where=sa.text(ACTIVE),sqlite_where=sa.text(ACTIVE))
        batch.create_index('uq_order_active_inquiry',['inquiry_id'],unique=True,postgresql_where=sa.text('inquiry_id IS NOT NULL AND '+ACTIVE),sqlite_where=sa.text('inquiry_id IS NOT NULL AND '+ACTIVE))


def downgrade():
    raise RuntimeError('Trade history is preserved; use a reviewed forward migration')
