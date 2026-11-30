from pydantic import ConfigDict, BaseModel, Field
from typing import Optional, List
from datetime import datetime, date

class Location(BaseModel):
    name: str
    address: str
    city: str
    state: str

class EventBase(BaseModel):
    title: str
    description: str
    startDate: date
    endDate: date
    startTime: str
    endTime: str
    location: Location
    category: str
    capacity: Optional[int] = None
    isPublic: bool = True
    requiresRSVP: bool = False
    groupId: Optional[str] = None
    status: str = Field(..., pattern="^(upcoming|ongoing|completed|cancelled)$")

class EventCreate(EventBase):
    pass

class EventUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    startDate: Optional[date] = None
    endDate: Optional[date] = None
    startTime: Optional[str] = None
    endTime: Optional[str] = None
    location: Optional[Location] = None
    category: Optional[str] = None
    capacity: Optional[int] = None
    isPublic: Optional[bool] = None
    requiresRSVP: Optional[bool] = None
    groupId: Optional[str] = None
    status: Optional[str] = Field(None, pattern="^(upcoming|ongoing|completed|cancelled)$")

class EventResponse(EventBase):
    id: str
    attendeeCount: int
    attendeeIds: List[str] = []
    createdBy: str
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class RSVPRequest(BaseModel):
    eventId: str

