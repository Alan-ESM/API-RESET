from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager, suppress
import logging
import time

import models  # noqa: F401
import uvicorn
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import ORJSONResponse
from fastapi.responses import JSONResponse

from config import settings
from controllers.auth_controller import router as auth_router
from controllers.grade_controller import router as grade_router
from controllers.meta_controller import router as meta_router
from controllers.student_controller import router as student_router
from database import AsyncSessionFactory, Base, engine
from services.backup_service import BackupService
from services.seed_service import SeedService

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    async with AsyncSessionFactory() as session:
        await SeedService(session).seed_default_data()
        await session.commit()

    backup_task = asyncio.create_task(BackupService().schedule())
    try:
        yield
    finally:
        backup_task.cancel()
        with suppress(asyncio.CancelledError):
            await backup_task


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Plateforme StudentCoreX de gestion des etudiants, des notes et de l'authentification JWT.",
    docs_url="/docs",
    openapi_url="/openapi.json",
    lifespan=lifespan,
    default_response_class=ORJSONResponse,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_allowed_origins),
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)


@app.middleware("http")
async def response_time_middleware(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    response.headers["X-Process-Time-Ms"] = f"{elapsed_ms:.2f}"
    response.headers["X-Response-Budget-Ms"] = str(settings.response_budget_ms)
    response.headers["X-Response-Budget-Status"] = "ok" if elapsed_ms <= settings.response_budget_ms else "exceeded"
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(_: Request, exc: Exception):
    logger.exception("Unhandled exception", exc_info=exc)
    return JSONResponse(status_code=500, content={"detail": "Erreur interne du serveur."})


app.include_router(meta_router)
app.include_router(auth_router, prefix="/auth", tags=["Authentication"])
app.include_router(student_router, prefix="/students", tags=["Students"])
app.include_router(grade_router, prefix="/grades", tags=["Grades"])


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
