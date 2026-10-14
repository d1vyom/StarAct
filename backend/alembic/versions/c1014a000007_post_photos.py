"""Private post-photo metadata and recoverable cleanup; preserve existing posts."""
from alembic import op
import sqlalchemy as sa

revision = 'c1014a000007'
down_revision = 'c1011a000006'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('postphotoasset',
        sa.Column('id', sa.Uuid(), primary_key=True),
        sa.Column('post_id', sa.Integer(), sa.ForeignKey('rfq.id'), nullable=False),
        sa.Column('object_key', sa.String(), unique=True, nullable=False),
        sa.Column('width', sa.Integer(), nullable=False), sa.Column('height', sa.Integer(), nullable=False),
        sa.Column('byte_size', sa.Integer(), nullable=False), sa.Column('state', sa.String(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False), sa.Column('lease_until', sa.DateTime(), nullable=False),
        sa.Column('cleanup_attempts', sa.Integer(), nullable=False), sa.Column('next_attempt_at', sa.DateTime()),
        sa.Column('cleanup_started_at', sa.DateTime()), sa.Column('error', sa.String()),
        sa.CheckConstraint("state IN ('staged','active','cleanup','failed')", name='ck_photo_state'),
        sa.CheckConstraint('width > 0 AND height > 0 AND byte_size > 0 AND byte_size <= 2097152', name='ck_photo_dimensions'))
    op.create_index('ix_postphotoasset_post_id', 'postphotoasset', ['post_id'])
    op.create_index('ix_postphotoasset_state', 'postphotoasset', ['state'])
    with op.batch_alter_table('rfq') as batch:
        batch.add_column(sa.Column('photo_asset_id', sa.Uuid(), nullable=True))
        batch.create_foreign_key('fk_rfq_photo_asset_id', 'postphotoasset', ['photo_asset_id'], ['id'])
        batch.create_index('ix_rfq_photo_asset_id', ['photo_asset_id'])
    if op.get_bind().dialect.name == 'postgresql':
        op.execute(sa.text('ALTER TABLE public.postphotoasset ENABLE ROW LEVEL SECURITY'))
        op.execute(sa.text('REVOKE ALL ON TABLE public.postphotoasset FROM PUBLIC'))
        for role in ['anon', 'authenticated']:
            if op.get_bind().scalar(sa.text('SELECT EXISTS (SELECT FROM pg_roles WHERE rolname=:role)'), {'role': role}):
                op.execute(sa.text(f'REVOKE ALL ON TABLE public.postphotoasset FROM {role}'))


def downgrade():
    raise RuntimeError('Photo and listing history are preserved; use a reviewed forward migration')
