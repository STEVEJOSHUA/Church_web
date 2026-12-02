from typing import List, Literal, Optional

from pydantic import AliasChoices, BaseModel, Field


class OtpRequest(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=120, validation_alias=AliasChoices("identifier", "mobile"))
    channel: Optional[Literal["sms", "email"]] = None


class OtpVerifyRequest(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=120, validation_alias=AliasChoices("identifier", "mobile"))
    code: str = Field(..., min_length=4, max_length=12)


class PasswordLoginRequest(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=120, validation_alias=AliasChoices("identifier", "mobile"))
    password: str = Field(..., min_length=1, max_length=128)


class PasswordChangeRequest(BaseModel):
    newPassword: str = Field(..., min_length=1, max_length=128)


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
