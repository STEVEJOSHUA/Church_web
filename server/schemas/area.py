from pydantic import ConfigDict, BaseModel, Field
from typing import Optional
from datetime import datetime


class AreaBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    isActive: bool = True


class AreaCreate(AreaBase):
    pass


class AreaUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    isActive: Optional[bool] = None


class AreaResponse(AreaBase):
    id: str
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
