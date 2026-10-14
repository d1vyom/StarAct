"""StarAct API — FastAPI entrypoint (Supabase Postgres).

Routes live in `app/api/routers/`. This file only wires the app together:
CORS, lifespan, and router registration. Alembic owns schema changes.
"""

from contextlib import asynccontextmanager
import asyncio

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routers import inquiries, marketplace, post_photos, admin, auth, businesses, health, orders, rfq, transport, workspace
from app.core.config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    from app.services.imports import recover_imports
    from app.core.db import _get_engine
    from sqlmodel import Session
    from sqlalchemy import inspect
    inspector = inspect(_get_engine())
    if inspector.has_table("importjob"):
        with Session(_get_engine()) as session: recover_imports(session)
    cleanup = None
    if settings.supabase_storage_key and inspector.has_table('postphotoasset'):
        from app.services.post_photos import cleanup_photos
        # One provider call at most; readiness never waits on Storage HTTP.
        cleanup = asyncio.create_task(asyncio.to_thread(cleanup_photos, 1))
    try:
        yield
    finally:
        if cleanup:
            await cleanup


app = FastAPI(
    title="StarAct API",
    version="1.0.0",
    description=(
        "Meerut business network, supply/demand marketplace and local logistics. "
        "Commission applies to the transport fee only."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(post_photos.PhotoRequestLimits)

for _router in (
    health.router,
    auth.router,
    businesses.router,
    rfq.router,
    orders.router,
    transport.router,
    admin.router,
    workspace.router,
    marketplace.router,
    post_photos.router,
    inquiries.router,
):
    app.include_router(_router)
