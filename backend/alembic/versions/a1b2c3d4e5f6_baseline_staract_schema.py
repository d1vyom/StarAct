"""Baseline StarAct schema.

Revision ID: a1b2c3d4e5f6
Revises:
Create Date: 2026-10-03

Baseline matching `app/models.py` as of 2026-10-03 (post order-lifecycle and
phone-session work). Fresh databases are created complete. On the existing
live Supabase database (tables already created by `metadata.create_all`),
run `alembic stamp head` instead of upgrading — this migration detects
existing tables and skips them, so `upgrade` is also safe.
"""

from alembic import op
import sqlalchemy as sa

revision = "a1b2c3d4e5f6"
down_revision = None
branch_labels = None
depends_on = None


def _tables_exist(conn, names: list[str]) -> set[str]:
    """Dialect-portable table check (works on Postgres and SQLite)."""
    from sqlalchemy import inspect

    present = set(inspect(conn).get_table_names())
    return {n for n in names if n in present}


def _add_column_if_missing(conn, table: str, column: str, ddl_type: str) -> None:
    """Portable ALTER TABLE ADD COLUMN (Postgres' IF NOT EXISTS is not on SQLite)."""
    from sqlalchemy import inspect

    cols = {c["name"] for c in inspect(conn).get_columns(table)}
    if column not in cols:
        op.execute(f'ALTER TABLE "{table}" ADD COLUMN {column} {ddl_type}')


def upgrade() -> None:
    conn = op.get_bind()
    existing = _tables_exist(
        conn, ["business", "rfq", "match", "order", "transportpartner", "booking", "otpcode", "phonesession"]
    )

    if "business" not in existing:
        op.create_table(
            "business",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(), nullable=False, index=True),
            sa.Column("type", sa.String(), nullable=False, server_default="supplier"),
            sa.Column("category", sa.String(), nullable=False, server_default="general", index=True),
            sa.Column("description", sa.String(), nullable=False, server_default=""),
            sa.Column("address", sa.String(), nullable=False, server_default=""),
            sa.Column("lat", sa.Float(), nullable=True),
            sa.Column("lng", sa.Float(), nullable=True),
            sa.Column("phone", sa.String(), nullable=False, server_default=""),
            sa.Column("verification_state", sa.String(), nullable=False, server_default="unverified", index=True),
            sa.Column("source", sa.String(), nullable=False, server_default="manual"),
            sa.Column("gst_number", sa.String(), nullable=False, server_default=""),
            sa.Column("embedding", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )

    if "rfq" not in existing:
        op.create_table(
            "rfq",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("buyer_id", sa.Integer(), sa.ForeignKey("business.id"), nullable=True),
            sa.Column("buyer_name", sa.String(), nullable=False, server_default=""),
            sa.Column("phone", sa.String(), nullable=False, server_default=""),
            sa.Column("description", sa.String(), nullable=False, server_default=""),
            sa.Column("quantity", sa.String(), nullable=False, server_default=""),
            sa.Column("category", sa.String(), nullable=False, server_default="general"),
            sa.Column("status", sa.String(), nullable=False, server_default="pending", index=True),
            sa.Column("embedding", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )

    if "match" not in existing:
        op.create_table(
            "match",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("rfq_id", sa.Integer(), sa.ForeignKey("rfq.id"), nullable=False, index=True),
            sa.Column("business_id", sa.Integer(), sa.ForeignKey("business.id"), nullable=False, index=True),
            sa.Column("score", sa.Float(), nullable=False, server_default="0"),
            sa.Column("reason", sa.String(), nullable=False, server_default=""),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )

    if "order" not in existing:
        op.create_table(
            "order",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("rfq_id", sa.Integer(), sa.ForeignKey("rfq.id"), nullable=False, index=True),
            sa.Column("supplier_id", sa.Integer(), sa.ForeignKey("business.id"), nullable=False, index=True),
            sa.Column("buyer_id", sa.Integer(), sa.ForeignKey("business.id"), nullable=True, index=True),
            sa.Column("status", sa.String(), nullable=False, server_default="confirmed", index=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.Column("accepted_at", sa.DateTime(), nullable=True),
            sa.Column("declined_at", sa.DateTime(), nullable=True),
            sa.Column("delivered_at", sa.DateTime(), nullable=True),
            sa.Column("cancelled_at", sa.DateTime(), nullable=True),
        )
    else:
        # Live DB path: create_all made the table before the lifecycle columns existed.
        for col in ("accepted_at", "declined_at", "delivered_at", "cancelled_at"):
            _add_column_if_missing(conn, "order", col, "TIMESTAMP")

    if "transportpartner" not in existing:
        op.create_table(
            "transportpartner",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(), nullable=False, index=True),
            sa.Column("phone", sa.String(), nullable=False, server_default=""),
            sa.Column("vehicle_type", sa.String(), nullable=False, server_default="tempo", index=True),
            sa.Column("service_area", sa.String(), nullable=False, server_default="Meerut"),
            sa.Column("verified", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("base_fare_per_km", sa.Float(), nullable=False, server_default="25"),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )

    if "booking" not in existing:
        op.create_table(
            "booking",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("order_id", sa.Integer(), sa.ForeignKey("order.id"), nullable=False, index=True),
            sa.Column("transport_partner_id", sa.Integer(), sa.ForeignKey("transportpartner.id"), nullable=False, index=True),
            sa.Column("pickup_address", sa.String(), nullable=False, server_default=""),
            sa.Column("drop_address", sa.String(), nullable=False, server_default=""),
            sa.Column("distance_km", sa.Float(), nullable=False, server_default="0"),
            sa.Column("fare", sa.Float(), nullable=False, server_default="0"),
            sa.Column("commission", sa.Float(), nullable=False, server_default="0"),
            sa.Column("status", sa.String(), nullable=False, server_default="booked", index=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )

    if "otpcode" not in existing:
        op.create_table(
            "otpcode",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("phone", sa.String(), nullable=False, index=True),
            sa.Column("code", sa.String(), nullable=False),
            sa.Column("expires_at", sa.DateTime(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )

    if "phonesession" not in existing:
        op.create_table(
            "phonesession",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("phone", sa.String(), nullable=False, index=True),
            sa.Column("token_hash", sa.String(), nullable=False, unique=True, index=True),
            sa.Column("role", sa.String(), nullable=False, server_default="workspace"),
            sa.Column("expires_at", sa.DateTime(), nullable=False, index=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.Column("last_used_at", sa.DateTime(), nullable=True),
        )

    if "rfq" in existing:
        _add_column_if_missing(conn, "rfq", "phone", "VARCHAR DEFAULT ''")
    if "business" in existing:
        _add_column_if_missing(conn, "business", "lat", "FLOAT")
        _add_column_if_missing(conn, "business", "lng", "FLOAT")


def downgrade() -> None:
    # Baseline downgrade: drop everything in dependency order. Rarely wanted.
    for table in ("booking", "match", "order", "rfq", "business", "transportpartner", "otpcode", "phonesession"):
        op.execute(f'DROP TABLE IF EXISTS "{table}"')
