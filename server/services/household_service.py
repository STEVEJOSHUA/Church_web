from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from bson.errors import InvalidId
from typing import List, Optional, Dict
from utils.helpers import str_to_object_id, get_current_timestamp
from schemas.household import HouseholdCreate, HouseholdUpdate
from services.person_service import get_people_by_household

async def create_household(db: AsyncIOMotorDatabase, household_data: HouseholdCreate) -> Dict:
    household_dict = household_data.model_dump()
    household_dict["memberIds"] = [ObjectId(mid) for mid in household_dict.get("memberIds", [])]
    household_dict["headOfHousehold"] = ObjectId(household_dict["headOfHousehold"])
    household_dict["createdAt"] = get_current_timestamp()
    household_dict["updatedAt"] = get_current_timestamp()
    
    result = await db.households.insert_one(household_dict)
    household = await db.households.find_one({"_id": result.inserted_id})
    household["id"] = str(household["_id"])
    household["memberIds"] = [str(mid) for mid in household["memberIds"]]
    household["headOfHousehold"] = str(household["headOfHousehold"])
    return household

async def get_household_by_id(db: AsyncIOMotorDatabase, household_id: str) -> Optional[Dict]:
    try:
        household = await db.households.find_one({"_id": str_to_object_id(household_id)})
        if household:
            household["id"] = str(household["_id"])
            household["memberIds"] = [str(mid) for mid in household.get("memberIds", [])]
            household["headOfHousehold"] = str(household["headOfHousehold"])
        return household
    except (ValueError, InvalidId):
        return None

async def get_household_by_person_id(db: AsyncIOMotorDatabase, person_id: str) -> Optional[Dict]:
    """Find household where this person is in memberIds or is head of household."""
    try:
        person_object_id = str_to_object_id(person_id)
        household = await db.households.find_one(
            {"$or": [{"memberIds": person_object_id}, {"headOfHousehold": person_object_id}]}
        )
        if household:
            household["id"] = str(household["_id"])
            household["memberIds"] = [str(mid) for mid in household.get("memberIds", [])]
            household["headOfHousehold"] = str(household["headOfHousehold"])
        return household
    except (ValueError, InvalidId):
        return None

async def get_all_households(db: AsyncIOMotorDatabase, skip: int = 0, limit: int = 100) -> tuple[List[Dict], int]:
    total = await db.households.count_documents({})
    cursor = db.households.find({}).skip(skip).limit(limit)
    households = await cursor.to_list(length=limit)
    
    for household in households:
        household["id"] = str(household["_id"])
        household["memberIds"] = [str(mid) for mid in household.get("memberIds", [])]
        household["headOfHousehold"] = str(household["headOfHousehold"])
    
    return households, total

async def update_household(db: AsyncIOMotorDatabase, household_id: str, household_data: HouseholdUpdate) -> Optional[Dict]:
    update_dict = {k: v for k, v in household_data.model_dump(exclude_unset=True).items() if v is not None}
    
    if "memberIds" in update_dict:
        update_dict["memberIds"] = [ObjectId(mid) for mid in update_dict["memberIds"]]
    if "headOfHousehold" in update_dict:
        update_dict["headOfHousehold"] = ObjectId(update_dict["headOfHousehold"])
    
    update_dict["updatedAt"] = get_current_timestamp()
    
    await db.households.update_one(
        {"_id": str_to_object_id(household_id)},
        {"$set": update_dict}
    )
    
    return await get_household_by_id(db, household_id)

async def delete_household(db: AsyncIOMotorDatabase, household_id: str) -> bool:
    result = await db.households.delete_one({"_id": str_to_object_id(household_id)})
    return result.deleted_count > 0

async def get_household_members(db: AsyncIOMotorDatabase, household_id: str) -> List[Dict]:
    household = await get_household_by_id(db, household_id)
    
    if not household:
        return []
    
    member_ids = household.get("memberIds", [])
    if member_ids:
        member_object_ids = []
        for mid in member_ids:
            if isinstance(mid, ObjectId):
                member_object_ids.append(mid)
            elif isinstance(mid, str):
                try:
                    member_object_ids.append(ObjectId(mid))
                except (ValueError, InvalidId):
                    continue
        
        if member_object_ids:
            cursor = db.people.find({"_id": {"$in": member_object_ids}})
            members = await cursor.to_list(length=1000)
            
            for member in members:
                member["id"] = str(member["_id"])
                if member.get("householdId"):
                    member["householdId"] = str(member["householdId"])
                if member.get("groups"):
                    member["groups"] = [str(gid) for gid in member["groups"]]
            return members
    return []

async def get_family_tree(db: AsyncIOMotorDatabase, household_id: str) -> Dict:
    household = await get_household_by_id(db, household_id)
    
    if not household:
        return None
    
    members = await get_household_members(db, household_id)
    
    return {
        "household": household,
        "members": members
    }

