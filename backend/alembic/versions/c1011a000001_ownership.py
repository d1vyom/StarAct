"""Explicit ownership, private application storage and safe legacy review.

Revision ID: c1011a000001
Revises: a1b2c3d4e5f6
"""
from alembic import op
import sqlalchemy as sa

revision = "c1011a000001"
down_revision = "a1b2c3d4e5f6"
branch_labels = None
depends_on = None


def upgrade():
    for table in ("business", "rfq", "transportpartner"):
        op.add_column(table, sa.Column("owner_id", sa.Uuid(), nullable=True))
        op.create_index(f"ix_{table}_owner_id", table, ["owner_id"])
    op.add_column("business", sa.Column("locality", sa.String(), nullable=False, server_default=""))
    op.add_column("business", sa.Column("city", sa.String(), nullable=False, server_default="Meerut"))
    op.add_column("business", sa.Column("publish_contact", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("transportpartner", sa.Column("available", sa.Boolean(), nullable=False, server_default=sa.true()))
    op.add_column("order", sa.Column("needs_review", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("booking", sa.Column("needs_review", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("booking", sa.Column("requester_id", sa.Uuid(), nullable=True))
    op.create_index("ix_booking_requester_id", "booking", ["requester_id"])
    for action in ("accepted", "picked_up", "delivered", "declined", "cancelled"):
        op.add_column("booking", sa.Column(action + "_at", sa.DateTime(), nullable=True))
        op.add_column("booking", sa.Column(action + "_by", sa.Uuid(), nullable=True))
    # No owner inference from phone. Preserve order states, and never invent pickup.
    op.execute(sa.text('UPDATE "order" SET needs_review = true'))
    op.execute(sa.text("UPDATE booking SET needs_review = true, status = CASE WHEN status = 'booked' THEN 'legacy_booked' ELSE status END"))
    op.create_table("adminaudit",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("action", sa.String(), nullable=False),
        sa.Column("entity_type", sa.String(), nullable=False),
        sa.Column("entity_id", sa.Integer(), nullable=False),
        sa.Column("actor_label", sa.String(), nullable=False),
        sa.Column("reason", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_adminaudit_entity_id", "adminaudit", ["entity_id"])
    if op.get_bind().dialect.name == "postgresql":
        # Application tables are served by FastAPI, never through the Data API.
        for table in ("business", "rfq", "match", "order", "transportpartner", "booking", "otpcode", "phonesession", "adminaudit"):
            op.execute(sa.text(f'ALTER TABLE public."{table}" ENABLE ROW LEVEL SECURITY'))
            op.execute(sa.text(f'REVOKE ALL ON TABLE public."{table}" FROM PUBLIC'))
            for role in ("anon", "authenticated"):
                exists = op.get_bind().scalar(sa.text("SELECT EXISTS (SELECT FROM pg_roles WHERE rolname=:role)"), {"role": role})
                if exists:
                    op.execute(sa.text(f'REVOKE ALL ON TABLE public."{table}" FROM {role}'))


def downgrade():
    raise RuntimeError("Ownership and audit history are preserved; use a reviewed forward migration")
