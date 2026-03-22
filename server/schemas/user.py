from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


class UserCreate(BaseModel):
    email: EmailStr
    password: str
    admin: bool = False
    firstName: str
    lastName: str
    personId: Optional[str] = None
    isActive: bool = True


class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    admin: Optional[bool] = None
    firstName: Optional[str] = None
    lastName: Optional[str] = None
    personId: Optional[str] = None
    isActive: Optional[bool] = None


class UserPublic(BaseModel):
    id: str
    email: str
    admin: bool
    firstName: str
    lastName: str
    displayName: Optional[str] = None
    personId: Optional[str] = None
    isActive: bool
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None
