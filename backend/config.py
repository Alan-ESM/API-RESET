from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR.parent
load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR.parent / ".env")


@dataclass(frozen=True)
class Settings:
    app_name: str = os.getenv("APP_NAME", "StudentCoreX")
    app_version: str = os.getenv("APP_VERSION", "2.1.0")
    db_driver: str = os.getenv("DB_DRIVER", "sqlite").strip().lower()
    db_host: str = os.getenv("DB_HOST", "localhost")
    db_port: int = int(os.getenv("DB_PORT", "3306"))
    db_user: str = os.getenv("DB_USER", "root")
    db_password: str = os.getenv("DB_PASSWORD", "")
    db_name: str = os.getenv("DB_NAME", "student_db")
    sqlite_path: str = os.getenv("SQLITE_PATH", str(BASE_DIR / "studentcore.db"))
    secret_key: str = os.getenv("SECRET_KEY", "studentcore-dev-secret")
    jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256")
    access_token_expire_minutes: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))
    backup_dir: str = os.getenv("BACKUP_DIR", str(PROJECT_DIR / "backup"))
    backup_interval_hours: int = int(os.getenv("BACKUP_INTERVAL_HOURS", "24"))
    enable_response_cache: bool = os.getenv("ENABLE_RESPONSE_CACHE", "true").lower() in {"1", "true", "yes"}
    response_budget_ms: int = int(os.getenv("RESPONSE_BUDGET_MS", "200"))
    cors_allowed_origins: tuple[str, ...] = tuple(
        item.strip()
        for item in os.getenv(
            "CORS_ALLOWED_ORIGINS",
            "http://localhost,http://127.0.0.1,http://192.168.0.10:8081,exp://127.0.0.1:8081",
        ).split(",")
        if item.strip()
    )

    @property
    def is_sqlite(self) -> bool:
        return self.db_driver == "sqlite"

    @property
    def database_url(self) -> str:
        if self.is_sqlite:
            return f"sqlite+aiosqlite:///{Path(self.sqlite_path).resolve().as_posix()}"
        return (
            f"mysql+aiomysql://{self.db_user}:{self.db_password}@"
            f"{self.db_host}:{self.db_port}/{self.db_name}"
        )

    @property
    def sync_database_url(self) -> str:
        if self.is_sqlite:
            return f"sqlite:///{Path(self.sqlite_path).resolve().as_posix()}"
        return (
            f"mysql+pymysql://{self.db_user}:{self.db_password}@"
            f"{self.db_host}:{self.db_port}/{self.db_name}"
        )

    @property
    def safe_database_url(self) -> str:
        if self.is_sqlite:
            return self.database_url
        password = "***" if self.db_password else ""
        return (
            f"mysql+aiomysql://{self.db_user}:{password}@"
            f"{self.db_host}:{self.db_port}/{self.db_name}"
        )


settings = Settings()
