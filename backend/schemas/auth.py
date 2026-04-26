from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, EmailStr, Field

from schemas.common import ORMModel


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class AuthUser(ORMModel):
    id: int
    full_name: str
    email: EmailStr
    role: str
    created_at: datetime


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: AuthUser
