from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from typing import List, Optional, Dict
from utils.helpers import str_to_object_id, get_current_timestamp, coerce_date_fields_to_datetime
from schemas.task import TaskCreate, TaskUpdate

async def create_task(db: AsyncIOMotorDatabase, task_data: TaskCreate, created_by: str) -> Dict:
    task_dict = task_data.model_dump()
    task_dict["assignedToId"] = ObjectId(task_dict["assignedToId"])
    task_dict["createdBy"] = ObjectId(created_by)
    task_dict["createdAt"] = get_current_timestamp()
    task_dict["updatedAt"] = get_current_timestamp()
    
    result = await db.tasks.insert_one(task_dict)
    task = await db.tasks.find_one({"_id": result.inserted_id})
    task["id"] = str(task["_id"])
    task["assignedToId"] = str(task["assignedToId"])
    task["createdBy"] = str(task["createdBy"])
    return task

async def get_task_by_id(db: AsyncIOMotorDatabase, task_id: str) -> Optional[Dict]:
    task = await db.tasks.find_one({"_id": str_to_object_id(task_id)})
    if task:
        task["id"] = str(task["_id"])
        task["assignedToId"] = str(task["assignedToId"])
        task["createdBy"] = str(task["createdBy"])
    return task

async def get_all_tasks(db: AsyncIOMotorDatabase, skip: int = 0, limit: int = 100, status: Optional[str] = None, priority: Optional[str] = None, person_id: Optional[str] = None) -> List[Dict]:
    query = {}
    if status:
        query["status"] = status
    if priority:
        query["priority"] = priority
    if person_id:
        query["assignedToId"] = ObjectId(person_id)
        query["assignedToType"] = "person"
    
    cursor = db.tasks.find(query).sort("dueDate", 1).skip(skip).limit(limit)
    tasks = await cursor.to_list(length=limit)
    
    for task in tasks:
        task["id"] = str(task["_id"])
        task["assignedToId"] = str(task["assignedToId"])
        task["createdBy"] = str(task["createdBy"])
    
    return tasks

async def update_task(db: AsyncIOMotorDatabase, task_id: str, task_data: TaskUpdate) -> Optional[Dict]:
    update_dict = {k: v for k, v in task_data.model_dump(exclude_unset=True).items() if v is not None}
    
    if "assignedToId" in update_dict:
        update_dict["assignedToId"] = ObjectId(update_dict["assignedToId"])
    coerce_date_fields_to_datetime(update_dict, ("dueDate",))

    update_dict["updatedAt"] = get_current_timestamp()
    
    await db.tasks.update_one(
        {"_id": str_to_object_id(task_id)},
        {"$set": update_dict}
    )
    
    return await get_task_by_id(db, task_id)

async def delete_task(db: AsyncIOMotorDatabase, task_id: str) -> bool:
    result = await db.tasks.delete_one({"_id": str_to_object_id(task_id)})
    return result.deleted_count > 0

