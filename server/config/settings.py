from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import field_validator, Field
from typing import List, Union, Annotated, Optional
import json
import secrets
import os

class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=("env", ".env"),
        env_file_encoding="utf-8",
        case_sensitive=True,
        env_ignore_empty=True,
        populate_by_name=True,
        extra="ignore",
    )

    APP_NAME: str = "Church Management API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    ENVIRONMENT: str = "development"
    
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    
    MONGODB_URL: str = "mongodb://localhost:27017"
    MONGODB_DB_NAME: str = "church_db"
    
    JWT_SECRET_KEY: Optional[str] = None
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 45
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    MAX_REQUEST_SIZE: int = 10 * 1024 * 1024

    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_BYTES: int = 5 * 1024 * 1024
    PUBLIC_BASE_URL: str = "http://127.0.0.1:8000"
    
    @field_validator('JWT_SECRET_KEY', mode='before')
    @classmethod
    def validate_jwt_secret(cls, v: Optional[str]) -> str:
        if v is None or v == "":
            env_key = os.getenv("JWT_SECRET_KEY")
            if env_key:
                return env_key
            if os.getenv("ENVIRONMENT", "development") == "production":
                raise ValueError("JWT_SECRET_KEY must be set in production environment")
            return secrets.token_urlsafe(32)
        if len(v) < 32:
            raise ValueError("JWT_SECRET_KEY must be at least 32 characters long")
        return v
    
    # Store as string to avoid JSON parsing issues, map from CORS_ORIGINS env var
    cors_origins_str: Annotated[
        str,
        Field(
            default="http://localhost:3101,http://localhost:3000,http://localhost:5173,http://localhost:8080",
            alias="CORS_ORIGINS"
        )
    ] = ""
    
    @field_validator('cors_origins_str', mode='before')
    @classmethod
    def validate_cors_origins_str(cls, v: Union[str, List[str], None]) -> str:
        """Convert CORS_ORIGINS to string format"""
        if v is None:
            return ""
        if isinstance(v, list):
            return ",".join(v)
        if isinstance(v, str):
            return v
        return ""
    
    @property
    def CORS_ORIGINS(self) -> List[str]:
        v = self.cors_origins_str.strip() if self.cors_origins_str else ""
        if not v:
            if self.ENVIRONMENT == "production":
                raise ValueError("CORS_ORIGINS must be set in production environment")
            return ["http://localhost:3101", "http://localhost:3000", "http://localhost:5173", "http://localhost:8080"]
        
        if v.startswith('[') and v.endswith(']'):
            try:
                return json.loads(v)
            except (json.JSONDecodeError, TypeError):
                pass
        
        return [origin.strip() for origin in v.split(',') if origin.strip()]
    
    @field_validator('DEBUG', mode='before')
    @classmethod
    def parse_debug(cls, v: Union[str, bool]) -> bool:
        if isinstance(v, bool):
            return v
        if isinstance(v, str):
            v_lower = v.lower().strip()
            if v_lower in ('true', '1', 'yes', 'on'):
                return True
            elif v_lower in ('false', '0', 'no', 'off'):
                return False
            return True
        return bool(v)


settings = Settings()

