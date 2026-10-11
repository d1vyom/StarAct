"""StarAct backend configuration — Supabase Postgres first."""

from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from pydantic_settings import BaseSettings

_BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(_BACKEND_DIR / ".env")


class Settings(BaseSettings):
    """Runtime settings. DATABASE_URL points at Supabase pooled URI."""

    database_url: str = ""
    allow_sqlite: bool = False
    openai_api_key: str = ""
    frontend_origin: str = "http://localhost:3000"
    commission_rate: float = 0.10
    demo_auth: bool = True
    admin_token: str = ""
    e2e_run_id: str = ""

    # --- OTP delivery -----------------------------------------------------------
    # "demo" sends nothing (the code surfaces via DEMO_AUTH). Real providers are
    # adapters in app/services/sms.py — enable by name plus their env vars.
    sms_provider: str = "demo"
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_from_number: str = ""
    # Reserved for a Firebase Phone Auth integration (client-side verify +
    # backend ID-token check). SMS OTP on Firebase requires the Blaze plan.
    firebase_project_id: str = ""
    firebase_api_key: str = ""

    class Config:
        extra = "ignore"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
