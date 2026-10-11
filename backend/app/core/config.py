"""StarAct backend configuration — Supabase Postgres first."""

from functools import lru_cache
from pathlib import Path
from decimal import Decimal
from pydantic import Field

from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(_BACKEND_DIR / ".env")


class Settings(BaseSettings):
    """Runtime settings. DATABASE_URL points at Supabase pooled URI."""

    database_url: str = ""
    allow_sqlite: bool = False
    openai_api_key: str = ""
    frontend_origin: str = "http://localhost:3000"
    commission_rate: Decimal = Field(default=Decimal('0.10'),ge=0,le=1,max_digits=5,decimal_places=4)
    demo_auth: bool = True
    admin_token: str = ""
    e2e_run_id: str = ""
    supabase_url: str = ""
    supabase_publishable_key: str = ""
    supabase_jwt_audience: str = "authenticated"
    supabase_jwt_algorithms: tuple[str, ...] = ("ES256", "RS256")
    supabase_allow_legacy_hs256: bool = False

    # --- OTP delivery -----------------------------------------------------------
    # "demo" sends nothing (the code surfaces via DEMO_AUTH). Real providers are
    # adapters in app/services/sms.py — enable by name plus their env vars.
    sms_provider: str = "demo"
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_from_number: str = ""
    model_config = SettingsConfigDict(extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
