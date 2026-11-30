from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query

from schemas.blessing import BlessingRequestCreate, BlessingRequestReply, BlessingRequestStatusUpdate
from services.blessing_service import create_blessing_request, get_all_blessings, get_blessing_by_id, reply_to_blessing, update_blessing_status
from services.notification_service import notify_safely
from services.person_service import get_person_by_id
from utils.dependencies import current_user_has_permission, display_name, get_current_user, get_db, require_admin_or_permissions
from utils.helpers import prepare_response

router = APIRouter()


def _can_read_all(user: dict) -> bool:
    return bool(user.get("admin") or current_user_has_permission(user, "blessings:read"))


@router.get("", response_model=dict)
async def list_blessings(skip: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=1000), status: Optional[str] = Query(None), db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    if _can_read_all(current_user):
        blessings = await get_all_blessings(db, skip=skip, limit=limit, status=status)
    elif current_user.get("personId"):
        blessings = await get_all_blessings(db, skip=skip, limit=limit, person_id=current_user["personId"], status=status)
    else:
        blessings = []
    return prepare_response(blessings, "Blessing requests retrieved successfully")


@router.get("/{blessing_id}", response_model=dict)
async def get_blessing(blessing_id: str, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    blessing = await get_blessing_by_id(db, blessing_id)
    if not blessing:
        raise HTTPException(status_code=404, detail="Blessing request not found")
    if not _can_read_all(current_user) and (not current_user.get("personId") or blessing.get("personId") != current_user["personId"]):
        raise HTTPException(status_code=403, detail="Access denied")
    return prepare_response(blessing, "Blessing request retrieved successfully")


@router.post("", response_model=dict)
async def create_blessing_endpoint(blessing_data: BlessingRequestCreate, background: BackgroundTasks, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    person_id = current_user.get("personId")
    if not person_id:
        raise HTTPException(status_code=400, detail="Your account is not linked to a member record")
    blessing = await create_blessing_request(db, blessing_data, person_id)
    person = await get_person_by_id(db, person_id)
    who = f"{person.get('firstName', '')} {person.get('lastName', '')}".strip() if person else "A member"
    background.add_task(notify_safely, db, {"roles": ["admin"], "exclude_user_id": current_user["_id"]}, "New blessing request", f"{who}: {blessing.get('requestMessage', '')}", "blessings", f"blessing-{blessing['id']}")
    return prepare_response(blessing, "Blessing request created successfully")


@router.put("/{blessing_id}/reply", response_model=dict)
async def reply_blessing_endpoint(blessing_id: str, reply_data: BlessingRequestReply, background: BackgroundTasks, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("blessings:write"))):
    blessing = await reply_to_blessing(db, blessing_id, reply_data, current_user.get("personId"), display_name(current_user))
    if not blessing:
        raise HTTPException(status_code=404, detail="Blessing request not found")
    background.add_task(notify_safely, db, {"person_ids": [blessing["personId"]]}, "Your blessing request has a reply", blessing.get("adminReply", ""), "blessings", f"blessing-{blessing['id']}")
    return prepare_response(blessing, "Reply sent successfully")


@router.put("/{blessing_id}/status", response_model=dict)
async def update_blessing_status_endpoint(blessing_id: str, status_data: BlessingRequestStatusUpdate, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("blessings:write"))):
    blessing = await update_blessing_status(db, blessing_id, status_data)
    if not blessing:
        raise HTTPException(status_code=404, detail="Blessing request not found")
    return prepare_response(blessing, "Status updated successfully")
