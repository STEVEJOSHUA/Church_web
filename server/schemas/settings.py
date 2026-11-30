from pydantic import ConfigDict, BaseModel, EmailStr, field_validator
from typing import Optional, List
from datetime import datetime

class ServiceTime(BaseModel):
    name: str
    day: str
    startTime: str
    endTime: str


class SettingsBase(BaseModel):
    churchName: str
    contactEmail: Optional[EmailStr] = None
    phone: str
    address: str
    serviceTimes: List[ServiceTime] = []

class SettingsUpdate(BaseModel):
    churchName: Optional[str] = None
    contactEmail: Optional[EmailStr] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    serviceTimes: Optional[List[ServiceTime]] = None

    @field_validator("contactEmail", mode="before")
    @classmethod
    def blank_email(cls, v):
        if isinstance(v, str) and not v.strip():
            return None
        return v

class SettingsResponse(SettingsBase):
    id: str
    updatedAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
