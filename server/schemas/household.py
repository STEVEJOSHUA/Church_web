from pydantic import ConfigDict, BaseModel, EmailStr, Field, field_validator
from typing import List, Optional
from datetime import datetime
from schemas.person import Address


def _blank_to_none(v):
    if isinstance(v, str) and not v.strip():
        return None
    return v


class HouseholdBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    address: Address
    phone: str = ""
    email: Optional[EmailStr] = None
    memberIds: List[str] = []
    headOfHousehold: str
    femaleHeadOfHousehold: Optional[str] = None

    @field_validator("email", "femaleHeadOfHousehold", mode="before")
    @classmethod
    def blank_optional(cls, v):
        return _blank_to_none(v)


class HouseholdCreate(HouseholdBase):
    pass

class HouseholdUpdate(BaseModel):
    @field_validator("email", mode="before")
    @classmethod
    def blank_email(cls, v):
        return _blank_to_none(v)

    name: Optional[str] = None
    address: Optional[Address] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    memberIds: Optional[List[str]] = None
    headOfHousehold: Optional[str] = None
    femaleHeadOfHousehold: Optional[str] = None

class HouseholdResponse(HouseholdBase):
    id: str
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class FamilyTreeResponse(BaseModel):
    household: HouseholdResponse
    members: List[dict]

