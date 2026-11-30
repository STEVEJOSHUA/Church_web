from pydantic import ConfigDict, BaseModel, Field
from typing import Optional
from datetime import datetime

class AnnouncementBase(BaseModel):
    title: str
    message: str
    imageUrl: Optional[str] = None
    priority: str = Field(..., pattern="^(normal|important|urgent)$")
    expiresAt: Optional[datetime] = None

class AnnouncementCreate(AnnouncementBase):
    pass

class AnnouncementUpdate(BaseModel):
    title: Optional[str] = None
    message: Optional[str] = None
    imageUrl: Optional[str] = None
    priority: Optional[str] = Field(None, pattern="^(normal|important|urgent)$")
    expiresAt: Optional[datetime] = None
    isActive: Optional[bool] = None

class AnnouncementResponse(AnnouncementBase):
    id: str
    createdBy: str
    createdAt: Optional[datetime] = None
    isActive: bool = True

    model_config = ConfigDict(from_attributes=True)

