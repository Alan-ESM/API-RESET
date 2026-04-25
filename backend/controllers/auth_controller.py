from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy.orm import Session

from config import get_db
from services.auth_service import login_user, register_user

router = APIRouter()


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=8, max_length=128)

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "username": "jean_dupont",
                "password": "monMotDePasse123",
            }
        }
    )


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "username": "jean_dupont",
                "email": "jean@example.com",
                "password": "monMotDePasse123",
            }
        }
    )


@router.post("/login", summary="Connexion utilisateur")
def login(request: LoginRequest, db: Session = Depends(get_db)):
    return login_user(db, request.username, request.password)


@router.post("/register", status_code=201, summary="Creation de compte")
def register(request: RegisterRequest, db: Session = Depends(get_db)):
    return register_user(db, request.username, request.email, request.password)
