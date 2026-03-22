from fastapi import APIRouter, Depends, HTTPException, Query
from motor.motor_asyncio import AsyncIOMotorDatabase
from schemas.group import GroupCreate, GroupUpdate
from services.group_service import (
    create_group,
    get_group_by_id,
    get_all_groups,
    get_groups_for_person,
    update_group,
    delete_group,
    add_member_to_group,
    remove_member_from_group,
)
from utils.dependencies import get_db, get_current_user, get_current_admin
from utils.helpers import prepare_response
from typing import Optional

router = APIRouter()

@router.get("", response_model=dict)
async def list_groups(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    category: Optional[str] = Query(None),
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    if current_user.get("admin"):
        groups = await get_all_groups(db, skip=skip, limit=limit, category=category)
        return prepare_response(groups, "Groups retrieved successfully")
    person_id = current_user.get("personId")
    if not person_id:
        return prepare_response([], "No groups found")
    groups = await get_groups_for_person(db, person_id, skip=skip, limit=limit, category=category)
    return prepare_response(groups, "User groups retrieved successfully")

@router.get("/{group_id}", response_model=dict)
async def get_group(
    group_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    group = await get_group_by_id(db, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    if not current_user.get("admin"):
        person_id = current_user.get("personId")
        if not person_id or person_id not in group.get("memberIds", []):
            raise HTTPException(status_code=403, detail="Access denied")

    return prepare_response(group, "Group retrieved successfully")

@router.post("", response_model=dict)
async def create_group_endpoint(
    group_data: GroupCreate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    try:
        group = await create_group(db, group_data)
        return prepare_response(group, "Group created successfully")
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/{group_id}", response_model=dict)
async def update_group_endpoint(
    group_id: str,
    group_data: GroupUpdate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    group = await update_group(db, group_id, group_data)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    return prepare_response(group, "Group updated successfully")

@router.delete("/{group_id}", response_model=dict)
async def delete_group_endpoint(
    group_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    deleted = await delete_group(db, group_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Group not found")
    
    return prepare_response({"id": group_id}, "Group deleted successfully")

@router.post("/{group_id}/members/{person_id}", response_model=dict)
async def add_member(
    group_id: str,
    person_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    group = await add_member_to_group(db, group_id, person_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    return prepare_response(group, "Member added successfully")

@router.delete("/{group_id}/members/{person_id}", response_model=dict)
async def remove_member(
    group_id: str,
    person_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    group = await remove_member_from_group(db, group_id, person_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    return prepare_response(group, "Member removed successfully")

