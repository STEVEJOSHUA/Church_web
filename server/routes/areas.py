from fastapi import APIRouter, Depends, HTTPException
from schemas.area import AreaCreate, AreaUpdate
from services.area_service import create_area, get_all_areas, get_area_by_id, update_area, delete_area
from utils.dependencies import (
    get_db,
    get_current_user,
    require_admin_or_permissions,
    current_user_has_permission,
)
from utils.helpers import prepare_response

router = APIRouter()


@router.get("", response_model=dict)
async def list_areas(
    active_only: bool = False,
    db=Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    can_read_all = current_user.get("admin") or current_user_has_permission(current_user, "areas:read")
    areas = await get_all_areas(db, active_only=active_only if can_read_all else True)
    return prepare_response(areas, "Areas retrieved successfully")


@router.get("/{area_id}", response_model=dict)
async def get_area(
    area_id: str,
    db=Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    area = await get_area_by_id(db, area_id)
    if not area:
        raise HTTPException(status_code=404, detail="Area not found")
    can_read_all = current_user.get("admin") or current_user_has_permission(current_user, "areas:read")
    if not can_read_all and not area.get("isActive"):
        raise HTTPException(status_code=404, detail="Area not found")
    return prepare_response(area, "Area retrieved successfully")


@router.post("", response_model=dict)
async def create_area_endpoint(
    data: AreaCreate,
    db=Depends(get_db),
    current_user: dict = Depends(require_admin_or_permissions("areas:write")),
):
    try:
        area = await create_area(db, data)
        return prepare_response(area, "Area created successfully")
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/{area_id}", response_model=dict)
async def update_area_endpoint(
    area_id: str,
    data: AreaUpdate,
    db=Depends(get_db),
    current_user: dict = Depends(require_admin_or_permissions("areas:write")),
):
    area = await update_area(db, area_id, data)
    if not area:
        raise HTTPException(status_code=404, detail="Area not found")
    return prepare_response(area, "Area updated successfully")


@router.delete("/{area_id}", response_model=dict)
async def delete_area_endpoint(
    area_id: str,
    db=Depends(get_db),
    current_user: dict = Depends(require_admin_or_permissions("areas:write")),
):
    try:
        deleted = await delete_area(db, area_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not deleted:
        raise HTTPException(status_code=404, detail="Area not found")
    return prepare_response({"id": area_id}, "Area deleted successfully")
