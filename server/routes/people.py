from fastapi import APIRouter, Depends, HTTPException, status, Query
from motor.motor_asyncio import AsyncIOMotorDatabase
from schemas.person import PersonCreate, PersonUpdate, PersonResponse
from services.person_service import (
    create_person, get_person_by_id, get_all_people, update_person,
    delete_person, search_people, get_people_by_household
)
from utils.dependencies import get_db, get_current_user, get_current_admin
from utils.helpers import prepare_response, prepare_paginated_response
from typing import Optional

router = APIRouter()

@router.get("", response_model=dict)
async def list_people(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    household_id: Optional[str] = Query(None, alias="householdId"),
    group_id: Optional[str] = Query(None, alias="groupId"),
    gender: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    if current_user.get("admin"):
        if search:
            people = await search_people(db, search)
            return prepare_response(people, "People retrieved successfully")
        else:
            filters = {}
            if household_id:
                filters["householdId"] = household_id
            if group_id:
                filters["groupId"] = group_id
            if gender:
                filters["gender"] = gender
            people, total = await get_all_people(db, skip=skip, limit=limit, filters=filters)
            return prepare_paginated_response(people, total, skip, limit, "People retrieved successfully")
    else:
        person_id = current_user.get("personId")
        if not person_id:
            return prepare_response([], "Person not found")
        person = await get_person_by_id(db, person_id)
        if not person:
            raise HTTPException(status_code=404, detail="Person not found")
        household_id = person.get("householdId")
        household_id_str = str(household_id) if household_id else None
        if household_id_str:
            people = await get_people_by_household(db, household_id_str)
        else:
            people = [person]
        return prepare_response(people, "Household members retrieved successfully")

@router.get("/{person_id}", response_model=dict)
async def get_person(
    person_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    user_person_id = current_user.get("personId")
    
    person = await get_person_by_id(db, person_id)
    if not person:
        raise HTTPException(status_code=404, detail="Person not found")
    
    if not current_user.get("admin") and person_id != user_person_id:
        if user_person_id:
            user_person = await get_person_by_id(db, user_person_id)
            if user_person:
                user_household_id = str(user_person.get("householdId")) if user_person.get("householdId") else None
                person_household_id = str(person.get("householdId")) if person.get("householdId") else None
                if user_household_id != person_household_id:
                    raise HTTPException(status_code=403, detail="Access denied")
    
    return prepare_response(person, "Person retrieved successfully")

@router.post("", response_model=dict)
async def create_person_endpoint(
    person_data: PersonCreate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    try:
        person = await create_person(db, person_data, str(current_user["_id"]))
        return prepare_response(person, "Person created successfully")
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/{person_id}", response_model=dict)
async def update_person_endpoint(
    person_id: str,
    person_data: PersonUpdate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    user_person_id = current_user.get("personId")
    
    if not current_user.get("admin") and person_id != user_person_id:
        raise HTTPException(status_code=403, detail="You can only update your own profile")
    
    person = await update_person(db, person_id, person_data)
    if not person:
        raise HTTPException(status_code=404, detail="Person not found")
    
    return prepare_response(person, "Person updated successfully")

@router.delete("/{person_id}", response_model=dict)
async def delete_person_endpoint(
    person_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    deleted = await delete_person(db, person_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Person not found")
    
    return prepare_response({"id": person_id}, "Person deleted successfully")

