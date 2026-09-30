"""StarAct backend configuration."""
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from pydantic_settings import BaseSettings

_BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(_BACKEND_DIR / ".env")
load_dotenv(_BACKEND_DIR / ".env.example", override=False)


class Settings(BaseSettings):
    """Runtime settings loaded from backend/.env with SQLite fallback."""

    database_url: str = ""  # empty → SQLite fallback (backend/staract.db)
    openai_api_key: str = ""
    frontend_origin: str = "http://localhost:3000"
    commission_rate: float = 0.10  # 10% of transport fee only (Brain.md)

    class Config:
        extra = "ignore"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
