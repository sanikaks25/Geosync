import os
from pathlib import Path
from typing import List, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent.parent

class Settings(BaseSettings):
    PROJECT_NAME: str = "GeoSync"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"

    # Environment
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Security
    SECRET_KEY: str = "geosync-super-secret-key-change-in-production-2026-secure"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours for dev usability

    # Database
    # Default to sqlite for local dev without requiring external DB service, easily overridden to postgresql://user:pass@host:5432/geosync
    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'geosync.db'}")

    # File Storage
    STORAGE_DIR: Path = BASE_DIR / "storage"
    BHOOMI_STORAGE_DIR: Path = BASE_DIR / "storage" / "bhoomi_uploads"
    MAX_UPLOAD_SIZE_BYTES: int = 50 * 1024 * 1024  # 50 MB
    MAX_RTC_UPLOAD_SIZE_BYTES: int = 15 * 1024 * 1024  # 15 MB for RTC documents
    ALLOWED_EXTENSIONS: List[str] = [".geojson", ".json", ".csv", ".zip", ".gpkg"]
    ALLOWED_RTC_EXTENSIONS: List[str] = [".pdf", ".png", ".jpg", ".jpeg", ".webp"]

    # Geospatial Defaults
    DEFAULT_PROJECT_CRS: str = "EPSG:4326"
    TARGET_MEASUREMENT_CRS: str = "EPSG:3857"

    # Official Bhoomi Gateway (Optional Government Integration)
    BHOOMI_API_ENDPOINT: Optional[str] = None
    BHOOMI_API_KEY: Optional[str] = None
    BHOOMI_CLIENT_ID: Optional[str] = None

    # AI-Assisted Extraction & Validation (Optional Gemini Provider)
    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-1.5-flash"

    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000"
    ]

    # Rate limiting & security
    RATE_LIMIT_LOGIN_PER_MINUTE: int = 15

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
settings.BHOOMI_STORAGE_DIR.mkdir(parents=True, exist_ok=True)
