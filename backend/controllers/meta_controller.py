from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import APIRouter, Depends

from config import settings
from database import get_db

router = APIRouter()


@router.get("/", tags=["Meta"], summary="Etat de l'API")
async def root() -> dict:
    return {
        "app": settings.app_name,
        "version": settings.app_version,
        "status": "online",
        "docs": "/docs",
        "openapi": "/openapi.json",
        "target_response_ms": settings.response_budget_ms,
    }


@router.get("/health", tags=["Meta"], summary="Sante de l'API")
async def health(db: AsyncSession = Depends(get_db)) -> dict:
    await db.execute(text("SELECT 1"))
    return {
        "status": "healthy",
        "app": settings.app_name,
        "version": settings.app_version,
        "database": settings.safe_database_url,
        "database_driver": settings.db_driver,
        "backup_dir": settings.backup_dir,
        "cache_enabled": settings.enable_response_cache,
    }
