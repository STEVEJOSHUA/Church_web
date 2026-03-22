from fastapi import APIRouter, Depends, HTTPException, Query
from motor.motor_asyncio import AsyncIOMotorDatabase
from schemas.blessing import BlessingRequestCreate, BlessingRequestReply, BlessingRequestStatusUpdate
from services.blessing_service import (
    create_blessing_request, get_blessing_by_id, get_all_blessings,
    reply_to_blessing, update_blessing_status
)
from utils.dependencies import get_db, get_current_user, get_current_admin
from utils.helpers import prepare_response
from typing import Optional

router = APIRouter()

@router.get("", response_model=dict)
async def list_blessings(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    status: Optional[str] = Query(None),
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    person_id = current_user.get("personId") if not current_user.get("admin") else None
    
    blessings = await get_all_blessings(db, skip=skip, limit=limit, person_id=person_id, status=status)
    return prepare_response(blessings, "Blessing requests retrieved successfully")

@router.get("/{blessing_id}", response_model=dict)
async def get_blessing(
    blessing_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    blessing = await get_blessing_by_id(db, blessing_id)
    if not blessing:
        raise HTTPException(status_code=404, detail="Blessing request not found")
    
    if not current_user.get("admin"):
        person_id = current_user.get("personId")
        blessing_person_id = str(blessing.get("personId")) if blessing.get("personId") else None
        if blessing_person_id != person_id:
            raise HTTPException(status_code=403, detail="Access denied")
    
    return prepare_response(blessing, "Blessing request retrieved successfully")

@router.post("", response_model=dict)
async def create_blessing_endpoint(
    blessing_data: BlessingRequestCreate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    try:
        person_id = current_user.get("personId")
        if not person_id:
            raise HTTPException(status_code=400, detail="Person ID not found for user")
        blessing = await create_blessing_request(db, blessing_data, person_id)
        return prepare_response(blessing, "Blessing request created successfully")
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/{blessing_id}/reply", response_model=dict)
async def reply_blessing_endpoint(
    blessing_id: str,
    reply_data: BlessingRequestReply,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    pid = current_user.get("personId")
    if not pid:
        raise HTTPException(status_code=400, detail="Administrator must be linked to a person to reply")
    blessing = await reply_to_blessing(db, blessing_id, reply_data, pid)
    if not blessing:
        raise HTTPException(status_code=404, detail="Blessing request not found")
    
    return prepare_response(blessing, "Reply sent successfully")

@router.put("/{blessing_id}/status", response_model=dict)
async def update_blessing_status_endpoint(
    blessing_id: str,
    status_data: BlessingRequestStatusUpdate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    blessing = await update_blessing_status(db, blessing_id, status_data)
    if not blessing:
        raise HTTPException(status_code=404, detail="Blessing request not found")
    
    return prepare_response(blessing, "Status updated successfully")

