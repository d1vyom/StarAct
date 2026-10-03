#!/usr/bin/env python3
"""Return the database to its empty production state.

The production database starts empty by design — businesses register themselves
or arrive through a field-visit spreadsheet. Run this after local testing:

    python3 backend/scripts/purge_db.py          # confirm the row counts, then purge
    python3 backend/scripts/purge_db.py --yes    # purge without the prompt

Requires DATABASE_URL in backend/.env.
"""

import sys
from pathlib import Path

import psycopg
from dotenv import dotenv_values

BACKEND_DIR = Path(__file__).resolve().parent.parent

# Child tables first — booking/match/order reference the others.
TABLES = [
    "booking",
    "match",
    "order",
    "rfq",
    "business",
    "transportpartner",
    "otpcode",
]


def main() -> int:
    url = dotenv_values(BACKEND_DIR / ".env").get("DATABASE_URL", "")
    if not url:
        print("DATABASE_URL is not set in backend/.env", file=sys.stderr)
        return 1
    url = url.replace("postgres://", "postgresql://", 1)

    with psycopg.connect(url, autocommit=True) as conn:
        counts = {
            t: conn.execute(f'SELECT count(*) FROM "{t}"').fetchone()[0] for t in TABLES
        }

    print("Current row counts:")
    for table, n in counts.items():
        print(f"  {table:<18} {n}")

    if not any(counts.values()):
        print("\nAlready empty. Nothing to do.")
        return 0

    if "--yes" not in sys.argv:
        answer = input("\nDelete all of the above? Type 'purge' to continue: ")
        if answer.strip() != "purge":
            print("Cancelled — nothing was deleted.")
            return 0

    with psycopg.connect(url, autocommit=True) as conn:
        for table in TABLES:
            conn.execute(f'DELETE FROM "{table}"')

    print("\nPurged. The database is back to its empty production state.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
