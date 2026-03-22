from pydantic import BaseModel, EmailStr
from typing import List, Optional
from datetime import datetime
from schemas.person import Address

class HouseholdBase(BaseModel):
    name: str
    address: Address
    phone: str
    email: EmailStr
    memberIds: List[str] = []
    headOfHousehold: str

class HouseholdCreate(HouseholdBase):
    pass

class HouseholdUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[Address] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    memberIds: Optional[List[str]] = None
    headOfHousehold: Optional[str] = None

class HouseholdResponse(HouseholdBase):
    id: str
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None

    class Config:
        from_attributes = True

class FamilyTreeResponse(BaseModel):
    household: HouseholdResponse
    members: List[dict]

