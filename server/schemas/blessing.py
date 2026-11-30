from pydantic import ConfigDict, BaseModel, Field
from typing import Optional
from datetime import datetime

class BlessingRequestBase(BaseModel):
    requestMessage: str
    requestImageUrl: Optional[str] = None

class BlessingRequestCreate(BlessingRequestBase):
    pass

class BlessingRequestReply(BaseModel):
    adminReply: str
    adminReplyImageUrl: Optional[str] = None

class BlessingRequestStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(pending|replied|completed)$")

class BlessingRequestResponse(BaseModel):
    id: str
    personId: str
    requestMessage: str
    requestImageUrl: Optional[str] = None
    status: str
    adminReply: Optional[str] = None
    adminReplyImageUrl: Optional[str] = None
    repliedBy: Optional[str] = None
    repliedAt: Optional[datetime] = None
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

