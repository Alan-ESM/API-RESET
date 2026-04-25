import logging
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import (
    APP_NAME,
    APP_VERSION,
    CORS_ALLOWED_ORIGINS,
    create_tables,
    get_database_status,
)
from controllers.auth_controller import router as auth_router
from controllers.detect_controller import router as detect_router
from controllers.history_controller import router as history_router

logger = logging.getLogger("xaf-sentry")


@asynccontextmanager
async def lifespan(app: FastAPI):
    table_status = create_tables()
    app.state.startup_checks = {"tables": table_status}

    if not table_status.get("ok", False):
        logger.warning("Database initialization skipped: %s", table_status.get("error"))

    yield


app = FastAPI(
    title=APP_NAME,
    description="API de detection de faux billets en Francs CFA (XAF) - Cameroun",
    version=APP_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api/v1/auth", tags=["Authentification"])
app.include_router(detect_router, prefix="/api/v1", tags=["Detection"])
app.include_router(history_router, prefix="/api/v1", tags=["Historique"])


@app.get("/", tags=["Health"])
def root():
    return {
        "status": "online",
        "app": APP_NAME,
        "version": APP_VERSION,
        "message": "API de detection de faux billets pour le Cameroun",
        "docs": "/docs",
    }


@app.get("/health", tags=["Health"])
def health_check():
    db_status = get_database_status()
    table_status = getattr(
        app.state,
        "startup_checks",
        {"tables": {"ok": False, "message": "Startup checks not available yet."}},
    )["tables"]

    return {
        "status": "healthy" if db_status.get("ok") else "degraded",
        "app": APP_NAME,
        "version": APP_VERSION,
        "database": db_status,
        "tables": table_status,
        "cors_allowed_origins": CORS_ALLOWED_ORIGINS,
    }


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
