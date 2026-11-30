from typing import Dict, List, Optional

from schemas.task import TaskCreate, TaskUpdate
from utils.helpers import clean_id, coerce_date_fields_to_datetime, get_current_timestamp


def serialize_task(task: Optional[Dict]) -> Optional[Dict]:
    if not task:
        return None
    out = dict(task)
    out["id"] = str(out["_id"])
    out["assignedToId"] = clean_id(out.get("assignedToId"))
    out["createdBy"] = clean_id(out.get("createdBy"))
    return out


async def _validate_assignee(db, assigned_to_id: str, assigned_to_type: str) -> str:
    aid = clean_id(assigned_to_id)
    collection = db.people if assigned_to_type == "person" else db.groups
    if not aid or not await collection.find_one({"_id": aid}):
        raise ValueError("The selected assignee does not exist")
    return aid


async def create_task(db, task_data: TaskCreate, created_by_person: Optional[str], created_by_user: Optional[str] = None, created_by_name: Optional[str] = None) -> Dict:
    task_dict = task_data.model_dump()
    coerce_date_fields_to_datetime(task_dict, ("dueDate",))
    task_dict["assignedToId"] = await _validate_assignee(db, task_dict["assignedToId"], task_dict["assignedToType"])
    task_dict["createdBy"] = clean_id(created_by_person)
    task_dict["createdByUserId"] = created_by_user
    task_dict["createdByName"] = created_by_name
    now = get_current_timestamp()
    task_dict["createdAt"] = now
    task_dict["updatedAt"] = now
    result = await db.tasks.insert_one(task_dict)
    return await get_task_by_id(db, result.inserted_id)


async def get_task_by_id(db, task_id: str) -> Optional[Dict]:
    tid = clean_id(task_id)
    if not tid:
        return None
    return serialize_task(await db.tasks.find_one({"_id": tid}))


async def get_all_tasks(db, skip: int = 0, limit: int = 100, status: Optional[str] = None, priority: Optional[str] = None, person_id: Optional[str] = None, group_ids: Optional[List[str]] = None) -> List[Dict]:
    status = None if status in (None, "", "all") else status
    query: Dict = {}
    if status:
        query["status"] = status
    if priority:
        query["priority"] = priority
    if person_id:
        scopes: List[Dict] = [{"assignedToType": "person", "assignedToId": person_id}]
        if group_ids:
            scopes.append({"assignedToType": "group", "assignedToId": {"$in": group_ids}})
        query["$or"] = scopes
    tasks = await db.tasks.find(query).sort("dueDate", 1).skip(skip).limit(limit).to_list(length=limit)
    return [serialize_task(t) for t in tasks]


def task_visible_to(task: Dict, person_id: Optional[str], group_ids: List[str]) -> bool:
    if not person_id:
        return False
    if task.get("assignedToType") == "person":
        return task.get("assignedToId") == person_id
    return task.get("assignedToId") in group_ids


async def update_task(db, task_id: str, task_data: TaskUpdate) -> Optional[Dict]:
    tid = clean_id(task_id)
    existing = await db.tasks.find_one({"_id": tid}) if tid else None
    if not existing:
        return None
    update_dict = {k: v for k, v in task_data.model_dump(exclude_unset=True).items() if v is not None}
    if "assignedToId" in update_dict or "assignedToType" in update_dict:
        update_dict["assignedToId"] = await _validate_assignee(
            db,
            update_dict.get("assignedToId", existing.get("assignedToId")),
            update_dict.get("assignedToType", existing.get("assignedToType")),
        )
    coerce_date_fields_to_datetime(update_dict, ("dueDate",))
    if update_dict.get("status") == "completed" and existing.get("status") != "completed":
        update_dict["completedAt"] = get_current_timestamp()
    update_dict["updatedAt"] = get_current_timestamp()
    await db.tasks.update_one({"_id": tid}, {"$set": update_dict})
    return await get_task_by_id(db, tid)


async def delete_task(db, task_id: str) -> bool:
    tid = clean_id(task_id)
    if not tid:
        return False
    result = await db.tasks.delete_one({"_id": tid})
    return result.deleted_count > 0
