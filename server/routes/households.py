from fastapi import APIRouter, Depends, HTTPException, Query

from schemas.household import HouseholdCreate, HouseholdUpdate
from schemas.marriage import MarriageCreate
from services.household_service import (
    assert_members_available_for_household,
    create_household,
    delete_household,
    get_all_households,
    get_family_tree,
    get_household_by_id,
    get_household_by_person_id,
    get_household_members,
    sync_household_member_people,
    update_household,
)
from services.marriage_service import create_household_from_marriage
from services.person_service import get_person_by_id
from utils.dependencies import current_user_has_permission, get_current_user, get_db, require_admin_or_permissions
from utils.helpers import prepare_paginated_response, prepare_response

router = APIRouter()


def _can_read_all(user: dict) -> bool:
    return bool(user.get("admin") or current_user_has_permission(user, "households:read"))


async def _own_household(db, current_user: dict):
    person_id = current_user.get("personId")
    if not person_id:
        return None
    person = await get_person_by_id(db, person_id)
    household = await get_household_by_id(db, person["householdId"]) if person and person.get("householdId") else None
    return household or await get_household_by_person_id(db, person_id)


@router.get("", response_model=dict)
async def list_households(skip: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=5000), db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    if _can_read_all(current_user):
        households, total = await get_all_households(db, skip=skip, limit=limit)
        return prepare_paginated_response(households, total, skip, limit, "Households retrieved successfully")
    household = await _own_household(db, current_user)
    if household:
        household["members"] = await get_household_members(db, household["id"])
    return prepare_response([household] if household else [], "Household retrieved successfully")


@router.post("/from-marriage", response_model=dict)
async def create_household_from_marriage_endpoint(body: MarriageCreate, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("households:write"))):
    try:
        household = await create_household_from_marriage(db, body.personId, body.spousePersonId, body.newSpouse, current_user["_id"], body.weddingDate)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return prepare_response(household, "Household created from marriage")


@router.get("/{household_id}", response_model=dict)
async def get_household(household_id: str, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    household = await get_household_by_id(db, household_id)
    if not household:
        raise HTTPException(status_code=404, detail="Household not found")
    if not _can_read_all(current_user):
        own = await _own_household(db, current_user)
        if not own or own["id"] != household["id"]:
            raise HTTPException(status_code=403, detail="Access denied")
    household["members"] = await get_household_members(db, household["id"])
    return prepare_response(household, "Household retrieved successfully")


@router.get("/{household_id}/family-tree", response_model=dict)
async def get_family_tree_endpoint(household_id: str, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    if not _can_read_all(current_user):
        own = await _own_household(db, current_user)
        if not own:
            raise HTTPException(status_code=404, detail="Household not found")
        household_id = own["id"]
    family_tree = await get_family_tree(db, household_id)
    if not family_tree:
        raise HTTPException(status_code=404, detail="Household not found")
    return prepare_response(family_tree, "Family tree retrieved successfully")


@router.post("", response_model=dict)
async def create_household_endpoint(household_data: HouseholdCreate, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("households:write"))):
    try:
        members = list(dict.fromkeys([household_data.headOfHousehold, *household_data.memberIds]))
        await assert_members_available_for_household(db, members, None)
        household = await create_household(db, household_data)
        await sync_household_member_people(db, household["id"], household["headOfHousehold"], household.get("femaleHeadOfHousehold"), household["memberIds"], None)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return prepare_response(await get_household_by_id(db, household["id"]), "Household created successfully")


@router.put("/{household_id}", response_model=dict)
async def update_household_endpoint(household_id: str, household_data: HouseholdUpdate, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("households:write"))):
    old = await get_household_by_id(db, household_id)
    if not old:
        raise HTTPException(status_code=404, detail="Household not found")
    prev_members = list(old.get("memberIds", []))
    try:
        merged_ids = household_data.memberIds if household_data.memberIds is not None else prev_members
        await assert_members_available_for_household(db, merged_ids, old["id"])
        household = await update_household(db, old["id"], household_data)
        await sync_household_member_people(db, household["id"], household["headOfHousehold"], household.get("femaleHeadOfHousehold"), household["memberIds"], prev_members)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return prepare_response(household, "Household updated successfully")


@router.delete("/{household_id}", response_model=dict)
async def delete_household_endpoint(household_id: str, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("households:write"))):
    if not await delete_household(db, household_id):
        raise HTTPException(status_code=404, detail="Household not found")
    return prepare_response({"id": household_id}, "Household deleted successfully")
