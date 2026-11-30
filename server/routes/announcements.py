from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query

from schemas.announcement import AnnouncementCreate, AnnouncementUpdate
from services.announcement_service import create_announcement, delete_announcement, get_all_announcements, get_announcement_by_id, update_announcement
from services.notification_service import notify_safely
from utils.dependencies import display_name, get_current_user, get_db, require_admin_or_permissions
from utils.helpers import prepare_response

router = APIRouter()


@router.get("", response_model=dict)
async def list_announcements(skip: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=1000), include_expired: bool = Query(False), db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    return prepare_response(await get_all_announcements(db, skip=skip, limit=limit, include_expired=include_expired), "Announcements retrieved successfully")


@router.get("/{announcement_id}", response_model=dict)
async def get_announcement(announcement_id: str, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    announcement = await get_announcement_by_id(db, announcement_id)
    if not announcement:
        raise HTTPException(status_code=404, detail="Announcement not found")
    return prepare_response(announcement, "Announcement retrieved successfully")


@router.post("", response_model=dict)
async def create_announcement_endpoint(announcement_data: AnnouncementCreate, background: BackgroundTasks, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("announcements:write"))):
    announcement = await create_announcement(db, announcement_data, current_user.get("personId"), current_user["_id"], display_name(current_user))
    prefix = {"urgent": "Urgent: ", "important": "Important: "}.get(announcement.get("priority"), "")
    background.add_task(notify_safely, db, {"all": True, "exclude_user_id": current_user["_id"]}, f"{prefix}{announcement['title']}", announcement.get("message", ""), "announcements", f"announcement-{announcement['id']}")
    return prepare_response(announcement, "Announcement created successfully")


@router.put("/{announcement_id}", response_model=dict)
async def update_announcement_endpoint(announcement_id: str, announcement_data: AnnouncementUpdate, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("announcements:write"))):
    announcement = await update_announcement(db, announcement_id, announcement_data)
    if not announcement:
        raise HTTPException(status_code=404, detail="Announcement not found")
    return prepare_response(announcement, "Announcement updated successfully")


@router.delete("/{announcement_id}", response_model=dict)
async def delete_announcement_endpoint(announcement_id: str, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("announcements:write"))):
    if not await delete_announcement(db, announcement_id):
        raise HTTPException(status_code=404, detail="Announcement not found")
    return prepare_response({"id": announcement_id}, "Announcement deleted successfully")
