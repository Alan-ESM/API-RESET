from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from schemas.auth import LoginRequest, LoginResponse
from services.auth_service import AuthService

router = APIRouter()


@router.post("/login", response_model=LoginResponse, summary="Connexion JWT")
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)) -> LoginResponse:
    return await AuthService(db).login(payload)
