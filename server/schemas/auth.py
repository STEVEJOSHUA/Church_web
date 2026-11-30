from typing import List, Optional

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    mobile: str = Field(..., min_length=3, max_length=120)
    password: str = Field(..., min_length=1, max_length=200)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    admin: bool
    volunteer: bool = False
    permissions: List[str] = []
    user_id: str
    person_id: Optional[str] = None


class RefreshTokenRequest(BaseModel):
    refreshToken: str


class ChangePasswordRequest(BaseModel):
    currentPassword: str = Field(..., min_length=1, max_length=200)
    newPassword: str = Field(..., min_length=8, max_length=200)
