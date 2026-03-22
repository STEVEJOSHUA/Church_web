from fastapi import APIRouter, Depends, HTTPException, Query
from motor.motor_asyncio import AsyncIOMotorDatabase
from schemas.household import HouseholdCreate, HouseholdUpdate, HouseholdResponse
from services.household_service import (
    create_household, get_household_by_id, get_all_households,
    update_household, delete_household, get_family_tree, get_household_by_person_id,
    get_household_members
)
from services.person_service import get_person_by_id
from utils.dependencies import get_db, get_current_user, get_current_admin
from utils.helpers import prepare_response, prepare_paginated_response
from typing import Optional

router = APIRouter()

@router.get("", response_model=dict)
async def list_households(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    if current_user.get("admin"):
        households, total = await get_all_households(db, skip=skip, limit=limit)
        return prepare_paginated_response(households, total, skip, limit, "Households retrieved successfully")
    else:
        person_id = current_user.get("personId")
        if not person_id:
            return prepare_response([], "No household found")
        person = await get_person_by_id(db, person_id)
        if not person:
            return prepare_response([], "No household found")
        
        # Try to get household by person's householdId
        household_id_str = str(person.get("householdId")) if person.get("householdId") else None
        household = None
        
        if household_id_str:
            # First try to get by householdId (works if it's a valid ObjectId)
            household = await get_household_by_id(db, household_id_str)
        
        # If that fails or householdId is missing, try to find household by person membership
        # This handles cases where householdId is in old format, missing, or invalid
        if not household:
            household = await get_household_by_person_id(db, person_id)
        
        if household:
            members = await get_household_members(db, household["id"])
            household["members"] = members
        
        return prepare_response([household] if household else [], "Household retrieved successfully")

@router.get("/{household_id}", response_model=dict)
async def get_household(
    household_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    household = await get_household_by_id(db, household_id)
    if not household:
        raise HTTPException(status_code=404, detail="Household not found")
    
    if not current_user.get("admin"):
        person_id = current_user.get("personId")
        if person_id:
            user_household = await get_household_by_person_id(db, person_id)
            if not user_household or user_household["id"] != household["id"]:
                raise HTTPException(status_code=403, detail="Access denied")
    
    members = await get_household_members(db, household_id)
    household["members"] = members
    
    return prepare_response(household, "Household retrieved successfully")

@router.get("/{household_id}/family-tree", response_model=dict)
async def get_family_tree_endpoint(
    household_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    if not current_user.get("admin"):
        person_id = current_user.get("personId")
        if not person_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        user_household = await get_household_by_person_id(db, person_id)
        if not user_household:
            raise HTTPException(status_code=404, detail="Household not found")
        
        household_id = user_household["id"]
    
    family_tree = await get_family_tree(db, household_id)
    if not family_tree:
        raise HTTPException(status_code=404, detail="Household not found")
    
    return prepare_response(family_tree, "Family tree retrieved successfully")

@router.post("", response_model=dict)
async def create_household_endpoint(
    household_data: HouseholdCreate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    try:
        household = await create_household(db, household_data)
        return prepare_response(household, "Household created successfully")
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/{household_id}", response_model=dict)
async def update_household_endpoint(
    household_id: str,
    household_data: HouseholdUpdate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    household = await update_household(db, household_id, household_data)
    if not household:
        raise HTTPException(status_code=404, detail="Household not found")
    
    return prepare_response(household, "Household updated successfully")

@router.delete("/{household_id}", response_model=dict)
async def delete_household_endpoint(
    household_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    deleted = await delete_household(db, household_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Household not found")
    
    return prepare_response({"id": household_id}, "Household deleted successfully")

