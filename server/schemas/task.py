from pydantic import ConfigDict, BaseModel, Field
from typing import Optional
from datetime import datetime, date

class TaskBase(BaseModel):
    title: str
    description: str
    status: str = Field(..., pattern="^(open|in-progress|completed|cancelled)$")
    priority: str = Field(..., pattern="^(low|medium|high)$")
    assignedToId: str
    assignedToType: str = Field(..., pattern="^(person|group)$")
    dueDate: date

class TaskCreate(TaskBase):
    pass

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = Field(None, pattern="^(open|in-progress|completed|cancelled)$")
    priority: Optional[str] = Field(None, pattern="^(low|medium|high)$")
    assignedToId: Optional[str] = None
    assignedToType: Optional[str] = Field(None, pattern="^(person|group)$")
    dueDate: Optional[date] = None

class TaskResponse(TaskBase):
    id: str
    createdBy: str
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

