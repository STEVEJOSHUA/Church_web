from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from typing import List, Optional, Dict
from datetime import datetime
from utils.helpers import str_to_object_id, get_current_timestamp, coerce_date_fields_to_datetime
from schemas.person import PersonCreate, PersonUpdate

async def create_person(db: AsyncIOMotorDatabase, person_data: PersonCreate, created_by: str) -> Dict:
    person_dict = person_data.model_dump()
    coerce_date_fields_to_datetime(person_dict, ("birthDate", "joinDate"))
    person_dict["householdId"] = ObjectId(person_dict["householdId"]) if person_dict.get("householdId") else None
    person_dict["groups"] = [ObjectId(gid) for gid in person_dict.get("groups", [])]
    person_dict["createdAt"] = get_current_timestamp()
    person_dict["updatedAt"] = get_current_timestamp()
    
    result = await db.people.insert_one(person_dict)
    person = await db.people.find_one({"_id": result.inserted_id})
    person["id"] = str(person["_id"])
    return person

async def get_person_by_id(db: AsyncIOMotorDatabase, person_id: str) -> Optional[Dict]:
    person = await db.people.find_one({"_id": str_to_object_id(person_id)})
    if person:
        person["id"] = str(person["_id"])
        if person.get("householdId"):
            # Convert ObjectId to string, or keep as string if already converted
            if isinstance(person["householdId"], ObjectId):
                person["householdId"] = str(person["householdId"])
            # If it's already a string, keep it (might be old format, but we'll handle that in queries)
        if person.get("groups"):
            person["groups"] = [str(gid) if isinstance(gid, ObjectId) else gid for gid in person["groups"]]
    return person

async def get_all_people(db: AsyncIOMotorDatabase, skip: int = 0, limit: int = 100, filters: Optional[Dict] = None) -> tuple[List[Dict], int]:
    query = {}
    if filters:
        if filters.get("householdId"):
            try:
                query["householdId"] = str_to_object_id(filters["householdId"])
            except ValueError:
                return [], 0
        if filters.get("groupId"):
            try:
                query["groups"] = str_to_object_id(filters["groupId"])
            except ValueError:
                return [], 0
        if filters.get("gender"):
            query["gender"] = filters["gender"]
        if filters.get("isActive") is not None:
            query["isActive"] = filters["isActive"]
    
    total = await db.people.count_documents(query)
    cursor = db.people.find(query).skip(skip).limit(limit)
    people = await cursor.to_list(length=limit)
    
    for person in people:
        person["id"] = str(person["_id"])
        if person.get("householdId"):
            person["householdId"] = str(person["householdId"])
        if person.get("groups"):
            person["groups"] = [str(gid) for gid in person["groups"]]
    
    return people, total

async def get_people_by_household(db: AsyncIOMotorDatabase, household_id: str) -> List[Dict]:
    people, _ = await get_all_people(db, filters={"householdId": household_id})
    return people

async def get_people_by_group(db: AsyncIOMotorDatabase, group_id: str) -> List[Dict]:
    people, _ = await get_all_people(db, filters={"groupId": group_id})
    return people

async def update_person(db: AsyncIOMotorDatabase, person_id: str, person_data: PersonUpdate) -> Optional[Dict]:
    update_dict = {k: v for k, v in person_data.model_dump(exclude_unset=True).items() if v is not None}
    
    if "householdId" in update_dict and update_dict["householdId"]:
        update_dict["householdId"] = ObjectId(update_dict["householdId"])
    if "groups" in update_dict and update_dict["groups"]:
        update_dict["groups"] = [ObjectId(gid) for gid in update_dict["groups"]]
    coerce_date_fields_to_datetime(update_dict, ("birthDate", "joinDate"))

    update_dict["updatedAt"] = get_current_timestamp()
    
    await db.people.update_one(
        {"_id": str_to_object_id(person_id)},
        {"$set": update_dict}
    )
    
    return await get_person_by_id(db, person_id)

async def delete_person(db: AsyncIOMotorDatabase, person_id: str) -> bool:
    result = await db.people.delete_one({"_id": str_to_object_id(person_id)})
    return result.deleted_count > 0

async def search_people(db: AsyncIOMotorDatabase, search_query: str) -> List[Dict]:
    from utils.helpers import sanitize_regex_pattern
    sanitized_query = sanitize_regex_pattern(search_query)
    query = {
        "$or": [
            {"firstName": {"$regex": sanitized_query, "$options": "i"}},
            {"lastName": {"$regex": sanitized_query, "$options": "i"}},
            {"email": {"$regex": sanitized_query, "$options": "i"}},
            {"phone": {"$regex": sanitized_query, "$options": "i"}}
        ]
    }
    
    cursor = db.people.find(query)
    people = await cursor.to_list(length=100)
    
    for person in people:
        person["id"] = str(person["_id"])
        if person.get("householdId"):
            person["householdId"] = str(person["householdId"])
        if person.get("groups"):
            person["groups"] = [str(gid) for gid in person["groups"]]
    
    return people

