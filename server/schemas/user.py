from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class UserCreate(BaseModel):
    mobile: str = Field(..., min_length=10, max_length=20)
    password: str = Field(..., min_length=8, max_length=200)
    admin: bool = False
    volunteer: bool = False
    permissions: List[str] = Field(default_factory=list)
    firstName: Optional[str] = None
    lastName: Optional[str] = None
    email: Optional[str] = None
    personId: Optional[str] = None
    isActive: bool = True


class UserUpdate(BaseModel):
    mobile: Optional[str] = Field(None, min_length=10, max_length=20)
    password: Optional[str] = Field(None, min_length=8, max_length=200)
    admin: Optional[bool] = None
    volunteer: Optional[bool] = None
    permissions: Optional[List[str]] = None
    firstName: Optional[str] = None
    lastName: Optional[str] = None
    email: Optional[str] = None
    personId: Optional[str] = None
    isActive: Optional[bool] = None


class UserPublic(BaseModel):
    id: str
    mobile: str
    admin: bool
    volunteer: bool = False
    permissions: List[str] = Field(default_factory=list)
    firstName: str
    lastName: str
    displayName: Optional[str] = None
    personId: Optional[str] = None
    isActive: bool
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None


class PortalAccountRequest(BaseModel):
    password: Optional[str] = Field(None, min_length=8, max_length=200)
    mobile: Optional[str] = None
