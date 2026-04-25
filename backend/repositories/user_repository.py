# backend/repositories/user_repository.py

from sqlalchemy.orm import Session
from models.user import User
from passlib.context import CryptContext
from typing import Optional

# ──────────────────────────────────────────────
# Configuration du hashage de mots de passe
# ──────────────────────────────────────────────
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(plain_password: str) -> str:
    """Chiffre un mot de passe en clair avec bcrypt."""
    return pwd_context.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Vérifie qu'un mot de passe correspond au hash stocké."""
    return pwd_context.verify(plain_password, hashed_password)


def get_user_by_username(db: Session, username: str) -> Optional[User]:
    """Récupère un utilisateur par son username."""
    return db.query(User).filter(User.username == username).first()


def get_user_by_email(db: Session, email: str) -> Optional[User]:
    """Récupère un utilisateur par son email."""
    return db.query(User).filter(User.email == email).first()


def get_user_by_id(db: Session, user_id: int) -> Optional[User]:
    """Récupère un utilisateur par son ID."""
    return db.query(User).filter(User.id == user_id).first()


def create_user(db: Session, username: str, email: str, password: str, role: str = "user") -> User:
    """
    Crée un nouvel utilisateur en base.
    Le mot de passe est automatiquement hashé avant stockage.
    """
    hashed = hash_password(password)
    user = User(
        username=username,
        email=email,
        hashed_password=hashed,
        role=role,
        is_active=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def get_all_users(db: Session, skip: int = 0, limit: int = 100):
    """Récupère tous les utilisateurs (pagination)."""
    return db.query(User).offset(skip).limit(limit).all()


def deactivate_user(db: Session, user_id: int) -> Optional[User]:
    """Désactive un compte utilisateur (soft delete)."""
    user = get_user_by_id(db, user_id)
    if user:
        user.is_active = False
        db.commit()
        db.refresh(user)
    return user