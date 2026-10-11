"""Decimal transport amounts and one active delivery per order."""
from alembic import op
import sqlalchemy as sa
revision='c1011a000005'
down_revision='c1011a000004'
branch_labels=None
depends_on=None
ACTIVE="status IN ('requested','accepted','picked_up','legacy_booked')"


def upgrade():
    bind=op.get_bind()
    duplicates=bind.execute(sa.text(f'SELECT order_id FROM booking WHERE {ACTIVE} GROUP BY order_id HAVING count(*)>1')).scalars().all()
    if duplicates:
        ids=[]
        for order_id in duplicates:
            ids.extend(bind.execute(sa.text(f'SELECT id FROM booking WHERE order_id=:id AND {ACTIVE} ORDER BY id'),{'id':order_id}).scalars().all())
        raise RuntimeError(f'Reconcile duplicate active booking IDs before migration: {sorted(ids)}')
    with op.batch_alter_table('transportpartner') as batch:
        batch.alter_column('base_fare_per_km',existing_type=sa.Float(),type_=sa.Numeric(14,2),postgresql_using='round(base_fare_per_km::numeric,2)')
    with op.batch_alter_table('booking') as batch:
        for name,precision in [('distance_km',8),('fare',14),('commission',14)]:
            batch.alter_column(name,existing_type=sa.Float(),type_=sa.Numeric(precision,2),postgresql_using=f'round({name}::numeric,2)')
        # Historical commission rates were not stored; preserve that uncertainty.
        batch.add_column(sa.Column('commission_rate',sa.Numeric(5,4),nullable=True))
        batch.create_index('uq_booking_active_order',['order_id'],unique=True,postgresql_where=sa.text(ACTIVE),sqlite_where=sa.text(ACTIVE))


def downgrade():
    raise RuntimeError('Delivery and money history are preserved; use a reviewed forward migration')
