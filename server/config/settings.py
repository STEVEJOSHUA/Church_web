import json
import os
import secrets
from typing import Annotated, List, Optional, Union

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def _truthy(v: Union[str, bool, None], default: bool) -> bool:
    if isinstance(v, bool):
        return v
    if v is None:
        return default
    text = str(v).strip().lower()
    if text in ("true", "1", "yes", "on"):
        return True
    if text in ("false", "0", "no", "off"):
        return False
    return default


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env",),
        env_file_encoding="utf-8",
        case_sensitive=True,
        env_ignore_empty=True,
        populate_by_name=True,
        extra="ignore",
    )

    APP_NAME: str = "Church Management API"
    APP_VERSION: str = "2.0.0"
    DEBUG: bool = False
    ENVIRONMENT: str = "production"

    HOST: str = "0.0.0.0"
    PORT: int = 8050

    AWS_REGION: str = "ap-south-1"
    AWS_ACCESS_KEY_ID: Optional[str] = None
    AWS_SECRET_ACCESS_KEY: Optional[str] = None
    DYNAMODB_TABLE_PREFIX: str = "church_"
    DYNAMODB_ENDPOINT_URL: Optional[str] = None
    DYNAMODB_AUTO_CREATE_TABLES: bool = True

    JWT_SECRET_KEY: Optional[str] = None
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 45
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    LOGIN_MAX_ATTEMPTS: int = 5
    LOGIN_WINDOW_SECONDS: int = 300

    MAX_REQUEST_SIZE: int = 12 * 1024 * 1024
    UPLOAD_DIR: str = "uploads"
    PRIVATE_UPLOAD_DIR: str = "private_uploads"
    MAX_UPLOAD_BYTES: int = 5 * 1024 * 1024
    PUBLIC_BASE_URL: str = "http://127.0.0.1:8050"

    VAPID_PUBLIC_KEY: Optional[str] = None
    VAPID_PRIVATE_KEY: Optional[str] = None
    VAPID_SUBJECT: str = "mailto:admin@example.com"

    BOOTSTRAP_ADMIN_MOBILE: Optional[str] = None
    BOOTSTRAP_ADMIN_PASSWORD: Optional[str] = None
    BOOTSTRAP_ADMIN_FIRST_NAME: str = "Church"
    BOOTSTRAP_ADMIN_LAST_NAME: str = "Admin"
    BOOTSTRAP_ADMIN_EMAIL: Optional[str] = None

    cors_origins_str: Annotated[
        str,
        Field(default="http://localhost:8040,http://127.0.0.1:8040", alias="CORS_ORIGINS"),
    ] = ""

    @field_validator("DEBUG", mode="before")
    @classmethod
    def parse_debug(cls, v: Union[str, bool, None]) -> bool:
        return _truthy(v, False)

    @field_validator("DYNAMODB_AUTO_CREATE_TABLES", mode="before")
    @classmethod
    def parse_auto_create(cls, v: Union[str, bool, None]) -> bool:
        return _truthy(v, True)

    @field_validator("JWT_SECRET_KEY", mode="before")
    @classmethod
    def validate_jwt_secret(cls, v: Optional[str]) -> str:
        if not v:
            if os.getenv("ENVIRONMENT", "production") in ("development", "test"):
                return secrets.token_urlsafe(48)
            raise ValueError("JWT_SECRET_KEY must be set (at least 32 characters)")
        if len(v) < 32:
            raise ValueError("JWT_SECRET_KEY must be at least 32 characters long")
        return v

    @field_validator("cors_origins_str", mode="before")
    @classmethod
    def validate_cors_origins_str(cls, v: Union[str, List[str], None]) -> str:
        if v is None:
            return ""
        if isinstance(v, list):
            return ",".join(v)
        return str(v)

    @property
    def CORS_ORIGINS(self) -> List[str]:
        v = (self.cors_origins_str or "").strip()
        if not v:
            return ["http://localhost:8040", "http://127.0.0.1:8040"]
        if v.startswith("[") and v.endswith("]"):
            try:
                return [str(o).rstrip("/") for o in json.loads(v)]
            except (json.JSONDecodeError, TypeError):
                pass
        return [origin.strip().rstrip("/") for origin in v.split(",") if origin.strip()]

    @property
    def push_enabled(self) -> bool:
        return bool(self.VAPID_PUBLIC_KEY and self.VAPID_PRIVATE_KEY)


settings = Settings()
