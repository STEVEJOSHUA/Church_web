from pydantic import ConfigDict, BaseModel
from typing import Optional, List
from datetime import datetime

class GroupBase(BaseModel):
    name: str
    description: str
    category: str
    memberIds: List[str] = []
    leaderId: Optional[str] = None
    photo: Optional[str] = None
    trackAttendance: bool = True
    tags: List[str] = []

class GroupCreate(GroupBase):
    pass

class GroupUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    memberIds: Optional[List[str]] = None
    leaderId: Optional[str] = None
    photo: Optional[str] = None
    trackAttendance: Optional[bool] = None
    tags: Optional[List[str]] = None

class GroupResponse(GroupBase):
    id: str
    memberCount: int
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

