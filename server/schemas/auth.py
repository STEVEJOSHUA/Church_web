from pydantic import BaseModel, EmailStr
from typing import Optional


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    admin: bool
    user_id: str
    person_id: Optional[str] = None


class RefreshTokenRequest(BaseModel):
    refreshToken: str
