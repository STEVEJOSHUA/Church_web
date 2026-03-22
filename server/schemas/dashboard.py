from pydantic import BaseModel
from typing import List, Optional

class DashboardStats(BaseModel):
    totalMembers: int
    totalFamilies: int
    totalGroups: int
    upcomingEvents: int
    pendingTasks: int
    pendingBlessings: int
    averageAttendance: float
    newMembersThisMonth: int

class UserDashboardStats(BaseModel):
    householdMembers: int
    myGroups: int
    upcomingEvents: int
    myTasks: int
    myBlessingRequests: int
    recentAnnouncements: List[dict]

