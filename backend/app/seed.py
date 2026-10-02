"""Create tables. No fake seed data — production starts empty.

Businesses and transport partners register themselves through the API.
"""

from app.db import create_db_and_tables


def seed() -> None:
    create_db_and_tables()
    print("Database tables ready. No seed data — businesses register via /api/businesses.")


if __name__ == "__main__":
    seed()
