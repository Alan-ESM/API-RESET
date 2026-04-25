import os
from pathlib import Path
from typing import Dict, List

from fastapi import HTTPException, status
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import declarative_base, sessionmaker

try:
    from dotenv import load_dotenv
except ImportError:  # pragma: no cover - optional dependency during migration
    load_dotenv = None

APP_NAME = "XAF-Sentry"
APP_VERSION = "1.1.1"
BASE_DIR = Path(__file__).resolve().parent

if load_dotenv is not None:
    load_dotenv(BASE_DIR / ".env")
    load_dotenv(BASE_DIR.parent / ".env")


def _env_flag(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _default_sqlite_url() -> str:
    sqlite_path = Path(os.getenv("SQLITE_PATH", BASE_DIR / "xaf_sentry.db")).expanduser()
    return f"sqlite:///{sqlite_path.resolve().as_posix()}"


def build_database_url() -> str:
    database_url = os.getenv("DATABASE_URL")
    if database_url:
        return database_url

    db_driver = os.getenv("DB_DRIVER", "sqlite").strip().lower()
    if db_driver == "mysql":
        db_user = os.getenv("DB_USER", "xafsentry_user")
        db_password = os.getenv("DB_PASSWORD", "")
        db_host = os.getenv("DB_HOST", "127.0.0.1")
        db_port = os.getenv("DB_PORT", "3306")
        db_name = os.getenv("DB_NAME", "xaf_sentry")
        return f"mysql+pymysql://{db_user}:{db_password}@{db_host}:{db_port}/{db_name}"

    return _default_sqlite_url()


DATABASE_URL = build_database_url()
DATABASE_DIALECT = make_url(DATABASE_URL).get_backend_name()
IS_SQLITE = DATABASE_DIALECT == "sqlite"

SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-secret-change-me")
ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))

CONFIDENCE_THRESHOLD = float(os.getenv("CONFIDENCE_THRESHOLD", "0.74"))

DEFAULT_CORS_ORIGINS = ",".join(
    [
        "http://localhost",
        "http://localhost:3000",
        "http://127.0.0.1",
        "http://127.0.0.1:3000",
        "exp://127.0.0.1:19000",
    ]
)
CORS_ALLOWED_ORIGINS: List[str] = [
    origin.strip()
    for origin in os.getenv("CORS_ALLOWED_ORIGINS", DEFAULT_CORS_ORIGINS).split(",")
    if origin.strip()
]
ENABLE_AUTO_CREATE_TABLES = _env_flag("ENABLE_AUTO_CREATE_TABLES", True)

engine_options = {"echo": False}
if IS_SQLITE:
    engine_options["connect_args"] = {"check_same_thread": False}
else:
    engine_options["pool_pre_ping"] = True
    engine_options["pool_recycle"] = 3600

engine = create_engine(DATABASE_URL, **engine_options)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_safe_database_url() -> str:
    return make_url(DATABASE_URL).render_as_string(hide_password=True)


def get_database_status() -> Dict[str, str]:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return {
            "ok": True,
            "dialect": DATABASE_DIALECT,
            "url": get_safe_database_url(),
        }
    except SQLAlchemyError as exc:
        return {
            "ok": False,
            "dialect": DATABASE_DIALECT,
            "url": get_safe_database_url(),
            "error": str(exc.__cause__ or exc),
        }


def create_tables() -> Dict[str, str]:
    if not ENABLE_AUTO_CREATE_TABLES:
        return {
            "ok": True,
            "message": "Table creation disabled by ENABLE_AUTO_CREATE_TABLES.",
        }

    import models.detection  # noqa: F401
    import models.user  # noqa: F401

    try:
        Base.metadata.create_all(bind=engine)
        return {"ok": True, "message": "Database tables are ready."}
    except SQLAlchemyError as exc:
        return {
            "ok": False,
            "message": "Database tables could not be created.",
            "error": str(exc.__cause__ or exc),
        }


def get_db():
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        yield db
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Base de donnees indisponible: {str(exc.__cause__ or exc)}",
        ) from exc
    finally:
        db.close()
