from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from cache import TTLCache
from database import get_db
from dependencies import require_roles
from models.user import User
from schemas.grade import GradeCreate, GradeResponse
from services.grade_service import GradeService

router = APIRouter()
grade_cache = TTLCache(ttl_seconds=20)


@router.post("", response_model=GradeResponse, status_code=status.HTTP_201_CREATED, summary="Ajouter une note")
async def create_grade(
    payload: GradeCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "teacher")),
) -> GradeResponse:
    return await GradeService(db, cache=grade_cache).create_grade(payload, current_user)
