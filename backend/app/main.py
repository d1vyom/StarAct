"""StarAct API — FastAPI entrypoint (Supabase Postgres).

Routes live in `app/api/routers/`. This file only wires the app together:
CORS, lifespan (table creation), and router registration.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routers import admin, auth, businesses, health, orders, rfq, transport
from app.core.config import settings
from app.core.db import create_db_and_tables


@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()
    yield


app = FastAPI(
    title="StarAct API",
    version="1.0.0",
    description=(
        "Hyperlocal B2B marketplace and fulfillment for Meerut's paper & packaging "
        "trade. Commission applies to the transport fee only."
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

for _router in (
    health.router,
    auth.router,
    businesses.router,
    rfq.router,
    orders.router,
    transport.router,
    admin.router,
):
    app.include_router(_router)
