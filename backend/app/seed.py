"""Seed the database with Meerut businesses + transport partners.

Run: python -m app.seed
Embeddings for supplier listings are generated at seed time (Data.md step 3:
listings are embedded at creation/claim time).
"""
import json

from sqlmodel import Session, select

from app.db import create_db_and_tables, engine
from app.embeddings import deserialize, embed, serialize
from app.models import Business, TransportPartner
from app.seed_data import SEED_BUSINESSES, SEED_TRANSPORT_PARTNERS


def listing_text(b: dict) -> str:
    """Text that gets embedded for a supplier listing (category + description)."""
    return f"{b['category'].replace('_', ' ')} supplier Meerut. {b['description']} {b['name']}"


def seed() -> None:
    create_db_and_tables()
    with Session(engine) as session:
        existing = session.exec(select(Business)).first()
        if existing:
            print("Database already seeded — skipping. (Delete staract.db to re-seed.)")
            return

        businesses: list[Business] = []
        for item in SEED_BUSINESSES:
            b = Business(
                name=item["name"],
                type="supplier",
                category=item["category"],
                description=item["description"],
                address=item["address"],
                lat=item["lat"],
                lng=item["lng"],
                phone=item["phone"],
                verification_state=item["state"],
                source=item["source"],
                gst_number=item.get("gst", ""),
            )
            b.embedding = serialize(embed(listing_text(item)))
            businesses.append(b)
            session.add(b)

        for item in SEED_TRANSPORT_PARTNERS:
            session.add(TransportPartner(**item))

        session.commit()
        print(f"Seeded {len(businesses)} businesses + {len(SEED_TRANSPORT_PARTNERS)} transport partners.")
        verified = sum(1 for b in businesses if b.verification_state == "verified")
        print(f"  verified: {verified}, unverified (admin-only): {len(businesses) - verified}")


if __name__ == "__main__":
    seed()
