from pydantic import BaseModel, EmailStr
from typing import Optional, List, Dict
from datetime import datetime

class ServiceTime(BaseModel):
    name: str
    day: str
    startTime: str
    endTime: str

class NotificationSettings(BaseModel):
    newBlessingRequests: bool = True
    eventRSVPs: bool = True
    taskAssignments: bool = True
    weeklySummary: bool = False


class PushNotificationSettings(BaseModel):
    desktopEnabled: bool = True
    soundEnabled: bool = False


class SettingsBase(BaseModel):
    churchName: str
    contactEmail: EmailStr
    phone: str
    website: str
    address: str
    serviceTimes: List[ServiceTime] = []
    notificationSettings: NotificationSettings = NotificationSettings()
    pushNotificationSettings: PushNotificationSettings = PushNotificationSettings()

class SettingsUpdate(BaseModel):
    churchName: Optional[str] = None
    contactEmail: Optional[EmailStr] = None
    phone: Optional[str] = None
    website: Optional[str] = None
    address: Optional[str] = None
    serviceTimes: Optional[List[ServiceTime]] = None
    notificationSettings: Optional[NotificationSettings] = None
    pushNotificationSettings: Optional[PushNotificationSettings] = None

class SettingsResponse(SettingsBase):
    id: str
    updatedAt: Optional[datetime] = None

    class Config:
        from_attributes = True

