"""StarAct backend configuration — Supabase Postgres first."""

from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from pydantic_settings import BaseSettings

_BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(_BACKEND_DIR / ".env")


class Settings(BaseSettings):
    """Runtime settings. DATABASE_URL points at Supabase pooled URI."""

    database_url: str = ""
    allow_sqlite: bool = False  # local dev only; production uses Postgres
    openai_api_key: str = ""
    frontend_origin: str = "http://localhost:3000"
    commission_rate: float = 0.10  # transport fee only, never trade value
    demo_auth: bool = True  # True → OTP code returned in response (dev). False → SMS path.

    class Config:
        extra = "ignore"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

# Per-vehicle base fares (INR/km) — logistics workflow for local fleet.
VEHICLE_FARES: dict[str, float] = {
    "e_rickshaw": 15.0,
    "auto": 18.0,
    "cab": 25.0,
    "chota_hathi": 28.0,
    "tempo": 22.0,
    "mini_truck": 32.0,
    "truck": 45.0,
}

VEHICLE_TYPES: tuple[str, ...] = tuple(VEHICLE_FARES)
