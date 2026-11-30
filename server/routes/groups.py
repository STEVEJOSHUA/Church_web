from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from schemas.group import GroupCreate, GroupUpdate
from services.group_service import (
    add_member_to_group,
    create_group,
    delete_group,
    get_all_groups,
    get_group_by_id,
    get_groups_for_person,
    remove_member_from_group,
    update_group,
)
from utils.dependencies import current_user_has_permission, get_current_user, get_db, require_admin_or_permissions
from utils.helpers import prepare_response

router = APIRouter()


def _can_read_all(user: dict) -> bool:
    return bool(user.get("admin") or current_user_has_permission(user, "groups:read"))


@router.get("", response_model=dict)
async def list_groups(skip: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=5000), category: Optional[str] = Query(None), db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    if _can_read_all(current_user):
        return prepare_response(await get_all_groups(db, skip=skip, limit=limit, category=category), "Groups retrieved successfully")
    person_id = current_user.get("personId")
    groups = await get_groups_for_person(db, person_id, skip=skip, limit=limit, category=category) if person_id else []
    return prepare_response(groups, "User groups retrieved successfully")


@router.get("/{group_id}", response_model=dict)
async def get_group(group_id: str, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    group = await get_group_by_id(db, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    if not _can_read_all(current_user):
        person_id = current_user.get("personId")
        if not person_id or person_id not in group.get("memberIds", []):
            raise HTTPException(status_code=403, detail="Access denied")
    return prepare_response(group, "Group retrieved successfully")


@router.post("", response_model=dict)
async def create_group_endpoint(group_data: GroupCreate, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("groups:write"))):
    try:
        return prepare_response(await create_group(db, group_data), "Group created successfully")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/{group_id}", response_model=dict)
async def update_group_endpoint(group_id: str, group_data: GroupUpdate, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("groups:write"))):
    try:
        group = await update_group(db, group_id, group_data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    return prepare_response(group, "Group updated successfully")


@router.delete("/{group_id}", response_model=dict)
async def delete_group_endpoint(group_id: str, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("groups:write"))):
    if not await delete_group(db, group_id):
        raise HTTPException(status_code=404, detail="Group not found")
    return prepare_response({"id": group_id}, "Group deleted successfully")


@router.post("/{group_id}/members/{person_id}", response_model=dict)
async def add_member(group_id: str, person_id: str, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("groups:write"))):
    try:
        group = await add_member_to_group(db, group_id, person_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    return prepare_response(group, "Member added successfully")


@router.delete("/{group_id}/members/{person_id}", response_model=dict)
async def remove_member(group_id: str, person_id: str, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("groups:write"))):
    group = await remove_member_from_group(db, group_id, person_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    return prepare_response(group, "Member removed successfully")
