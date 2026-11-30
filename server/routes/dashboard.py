from fastapi import APIRouter, Depends, HTTPException, status

from services.dashboard_service import get_admin_dashboard_stats, get_user_dashboard_stats
from utils.dependencies import get_current_user, get_db, require_admin_or_permissions
from utils.helpers import prepare_response

router = APIRouter()


@router.get("/admin", response_model=dict)
async def admin_dashboard(db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("dashboard:read"))):
    return prepare_response(await get_admin_dashboard_stats(db), "Dashboard stats retrieved successfully")


@router.get("/user", response_model=dict)
async def user_dashboard(db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    person_id = current_user.get("personId")
    if not person_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Your account is not linked to a member record")
    return prepare_response(await get_user_dashboard_stats(db, person_id), "Dashboard stats retrieved successfully")
