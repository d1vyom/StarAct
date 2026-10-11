from fastapi import APIRouter
from app.core.config import settings

router = APIRouter(tags=["health"])


@router.get("/api/health")
def health() -> dict:
    result = {"status": "ok"}
    if settings.e2e_run_id:
        result["test_run"] = settings.e2e_run_id
    return result
