from pydantic import ConfigDict, BaseModel
from typing import Optional, List
from datetime import datetime

class AttendanceRecordBase(BaseModel):
    personId: str
    eventId: str
    checkInTime: datetime
    checkOutTime: Optional[datetime] = None
    notes: Optional[str] = None

class AttendanceRecordCreate(BaseModel):
    personIds: List[str]
    eventId: str
    checkInTime: Optional[datetime] = None

class AttendanceRecordResponse(AttendanceRecordBase):
    id: str
    createdAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class EventAttendanceResponse(BaseModel):
    eventId: str
    eventTitle: str
    totalAttendees: int
    records: List[AttendanceRecordResponse]

