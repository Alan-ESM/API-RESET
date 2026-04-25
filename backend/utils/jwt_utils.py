# backend/utils/jwt_utils.py

from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from fastapi import HTTPException, status
from config import SECRET_KEY, ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """
    Génère un token JWT signé contenant les données utilisateur.
    
    Args:
        data: Dictionnaire avec les données à encoder (ex: {"sub": "username"})
        expires_delta: Durée de validité optionnelle
    
    Returns:
        Token JWT sous forme de string
    """
    to_encode = data.copy()

    expire = datetime.utcnow() + (
        expires_delta if expires_delta
        else timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire})

    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def verify_token(token: str) -> dict:
    """
    Vérifie et décode un token JWT.
    
    Args:
        token: Le token JWT reçu dans le header Authorization
    
    Returns:
        Le payload décodé (dictionnaire)
    
    Raises:
        HTTPException 401 si le token est invalide ou expiré
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token invalide ou expiré",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
        return payload
    except JWTError:
        raise credentials_exception


def extract_username_from_token(token: str) -> str:
    """
    Extrait uniquement le username depuis un token JWT valide.
    """
    payload = verify_token(token)
    return payload.get("sub")