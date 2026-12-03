from pydantic import ConfigDict, BaseModel, EmailStr, Field, field_validator, model_validator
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
    email: Optional[EmailStr] = None
    phone: str = ""
    mobilePhone: Optional[str] = None
    birthDate: date
    weddingDate: Optional[date] = None
    gender: str = Field(..., pattern="^(male|female)$")
    maritalStatus: str = Field(..., pattern="^(single|married|widowed|divorced)$")
    householdId: Optional[str] = None
    originHouseholdId: Optional[str] = None
    role: str = Field(..., pattern="^(head|spouse|child|parent|relative)$")
    groups: List[str] = []
    areaId: Optional[str] = None
    avatar: Optional[str] = None
    baptismCertificate: Optional[str] = None
    address: Address
    joinDate: date
    isActive: bool = True
    notes: Optional[str] = None

    @field_validator("email", "householdId", "originHouseholdId", "areaId", "mobilePhone", mode="before")
    @classmethod
    def blank_to_none(cls, v):
        if isinstance(v, str) and not v.strip():
            return None
        return v

    @model_validator(mode="after")
    def married_requires_wedding_date(self):
        if self.maritalStatus == "married" and not self.weddingDate:
            raise ValueError("Wedding date is required when marital status is married")
        if self.maritalStatus != "married" and self.weddingDate:
            raise ValueError("Wedding date is only allowed when marital status is married")
        return self

class PersonCreate(PersonBase):
    pass


class PersonImport(PersonBase):
    """A person from a bulk import: last name, birth date and wedding date may still be
    unknown. They are saved empty (never guessed) and listed as missing details."""

    lastName: str = ""
    birthDate: Optional[date] = None

    @model_validator(mode="after")
    def married_requires_wedding_date(self):  # replaces the strict check of PersonBase
        if self.maritalStatus != "married" and self.weddingDate:
            raise ValueError("Wedding date is only allowed when marital status is married")
        return self

class PersonUpdate(BaseModel):
    firstName: Optional[str] = None
    lastName: Optional[str] = None
    middleName: Optional[str] = None
    nickName: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    mobilePhone: Optional[str] = None
    birthDate: Optional[date] = None
    weddingDate: Optional[date] = None
    gender: Optional[str] = Field(None, pattern="^(male|female)$")
    maritalStatus: Optional[str] = Field(None, pattern="^(single|married|widowed|divorced)$")
    householdId: Optional[str] = None
    originHouseholdId: Optional[str] = None
    role: Optional[str] = Field(None, pattern="^(head|spouse|child|parent|relative)$")
    groups: Optional[List[str]] = None
    areaId: Optional[str] = None
    avatar: Optional[str] = None
    baptismCertificate: Optional[str] = None
    address: Optional[Address] = None
    joinDate: Optional[date] = None
    isActive: Optional[bool] = None
    notes: Optional[str] = None

    @field_validator("email", mode="before")
    @classmethod
    def blank_email(cls, v):
        if isinstance(v, str) and not v.strip():
            return None
        return v

class PersonResponse(PersonBase):
    id: str
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
