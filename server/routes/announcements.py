from fastapi import APIRouter, Depends, HTTPException, Query, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from schemas.announcement import AnnouncementCreate, AnnouncementUpdate
from services.announcement_service import (
    create_announcement, get_announcement_by_id, get_all_announcements,
    update_announcement, delete_announcement
)
from utils.dependencies import get_db, get_current_user, get_current_admin
from utils.helpers import prepare_response

router = APIRouter()

@router.get("", response_model=dict)
async def list_announcements(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    include_expired: bool = Query(False),
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    announcements = await get_all_announcements(db, skip=skip, limit=limit, include_expired=include_expired)
    return prepare_response(announcements, "Announcements retrieved successfully")

@router.get("/{announcement_id}", response_model=dict)
async def get_announcement(
    announcement_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    announcement = await get_announcement_by_id(db, announcement_id)
    if not announcement:
        raise HTTPException(status_code=404, detail="Announcement not found")
    
    return prepare_response(announcement, "Announcement retrieved successfully")

@router.post("", response_model=dict)
async def create_announcement_endpoint(
    announcement_data: AnnouncementCreate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    try:
        pid = current_user.get("personId")
        if not pid:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Administrator must be linked to a person to create announcements",
            )
        announcement = await create_announcement(db, announcement_data, pid)
        return prepare_response(announcement, "Announcement created successfully")
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/{announcement_id}", response_model=dict)
async def update_announcement_endpoint(
    announcement_id: str,
    announcement_data: AnnouncementUpdate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    announcement = await update_announcement(db, announcement_id, announcement_data)
    if not announcement:
        raise HTTPException(status_code=404, detail="Announcement not found")
    
    return prepare_response(announcement, "Announcement updated successfully")

@router.delete("/{announcement_id}", response_model=dict)
async def delete_announcement_endpoint(
    announcement_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    deleted = await delete_announcement(db, announcement_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Announcement not found")
    
    return prepare_response({"id": announcement_id}, "Announcement deleted successfully")

