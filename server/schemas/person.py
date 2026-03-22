from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime, date

class Address(BaseModel):
    street: str
    city: str
    state: str
    zip: str

class PersonBase(BaseModel):
    firstName: str
    lastName: str
    middleName: Optional[str] = None
    nickName: Optional[str] = None
    email: EmailStr
    phone: str
    mobilePhone: Optional[str] = None
    birthDate: date
    gender: str = Field(..., pattern="^(male|female)$")
    maritalStatus: str = Field(..., pattern="^(single|married|widowed|divorced)$")
    householdId: Optional[str] = None
    role: str = Field(..., pattern="^(head|spouse|child|parent|relative)$")
    groups: List[str] = []
    avatar: Optional[str] = None
    address: Address
    joinDate: date
    isActive: bool = True
    notes: Optional[str] = None

class PersonCreate(PersonBase):
    pass

class PersonUpdate(BaseModel):
    firstName: Optional[str] = None
    lastName: Optional[str] = None
    middleName: Optional[str] = None
    nickName: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    mobilePhone: Optional[str] = None
    birthDate: Optional[date] = None
    gender: Optional[str] = Field(None, pattern="^(male|female)$")
    maritalStatus: Optional[str] = Field(None, pattern="^(single|married|widowed|divorced)$")
    householdId: Optional[str] = None
    role: Optional[str] = Field(None, pattern="^(head|spouse|child|parent|relative)$")
    groups: Optional[List[str]] = None
    avatar: Optional[str] = None
    address: Optional[Address] = None
    joinDate: Optional[date] = None
    isActive: Optional[bool] = None
    notes: Optional[str] = None

class PersonResponse(PersonBase):
    id: str
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None

    class Config:
        from_attributes = True

