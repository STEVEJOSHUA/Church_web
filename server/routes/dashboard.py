from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from services.dashboard_service import get_admin_dashboard_stats, get_user_dashboard_stats
from utils.dependencies import get_db, get_current_user, get_current_admin
from utils.helpers import prepare_response

router = APIRouter()

@router.get("/admin", response_model=dict)
async def admin_dashboard(
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    stats = await get_admin_dashboard_stats(db)
    return prepare_response(stats, "Dashboard stats retrieved successfully")

@router.get("/user", response_model=dict)
async def user_dashboard(
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    from bson import ObjectId
    person_id_obj = current_user.get("personId")
    person_id = str(person_id_obj) if person_id_obj else None
    if not person_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Person ID not found for user"
        )
    stats = await get_user_dashboard_stats(db, person_id)
    return prepare_response(stats, "Dashboard stats retrieved successfully")

