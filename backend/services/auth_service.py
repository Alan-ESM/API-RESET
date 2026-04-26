from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from models.user import User
from config import settings
from repositories.user_repository import UserRepository
from schemas.auth import LoginRequest, LoginResponse
from security import PasswordManager, TokenManager


class AuthService:
    def __init__(self, session: AsyncSession) -> None:
        self.user_repository = UserRepository(session)

    async def login(self, payload: LoginRequest) -> LoginResponse:
        user = await self.user_repository.get_by_email(payload.email)
        if not user or not PasswordManager.verify_password(payload.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Email ou mot de passe incorrect.",
            )

        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Votre compte est desactive.",
            )

        token = TokenManager.create_access_token(
            subject=user.email,
            extra_claims={"role": user.role, "user_id": user.id},
        )
        return LoginResponse(
            access_token=token,
            expires_in=settings.access_token_expire_minutes * 60,
            user=user,
        )

    async def ensure_user(self, *, full_name: str, email: str, password: str, role: str) -> User:
        existing = await self.user_repository.get_by_email(email)
        if existing:
            return existing

        user = User(
            full_name=full_name,
            email=email,
            password_hash=PasswordManager.hash_password(password),
            role=role,
        )
        return await self.user_repository.create(user)
