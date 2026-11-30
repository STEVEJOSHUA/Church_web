from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query

from schemas.task import TaskCreate, TaskUpdate
from services.notification_service import group_member_person_ids, notify_safely
from services.person_service import get_person_by_id
from services.task_service import create_task, delete_task, get_all_tasks, get_task_by_id, task_visible_to, update_task
from utils.dependencies import current_user_has_permission, display_name, get_current_user, get_db, require_admin_or_permissions
from utils.helpers import prepare_response

router = APIRouter()

MEMBER_EDITABLE = frozenset({"status"})


def _can_read_all(user: dict) -> bool:
    return bool(user.get("admin") or current_user_has_permission(user, "tasks:read"))


async def _scope(db, current_user: dict):
    person = await get_person_by_id(db, current_user.get("personId"))
    return (person["id"], person.get("groups", [])) if person else (None, [])


async def _notify_assignee(background: BackgroundTasks, db, task: dict, actor: dict, title: str) -> None:
    if task.get("assignedToType") == "person":
        people = [task["assignedToId"]]
    else:
        people = await group_member_person_ids(db, task["assignedToId"])
    background.add_task(notify_safely, db, {"person_ids": people, "exclude_user_id": actor["_id"]}, title, task.get("title", ""), "tasks", f"task-{task['id']}")


@router.get("", response_model=dict)
async def list_tasks(skip: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=5000), task_status: Optional[str] = Query(None, alias="status"), priority: Optional[str] = Query(None), db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    if _can_read_all(current_user):
        tasks = await get_all_tasks(db, skip=skip, limit=limit, status=task_status, priority=priority)
    else:
        person_id, groups = await _scope(db, current_user)
        tasks = await get_all_tasks(db, skip=skip, limit=limit, status=task_status, priority=priority, person_id=person_id, group_ids=groups) if person_id else []
    return prepare_response(tasks, "Tasks retrieved successfully")


@router.get("/{task_id}", response_model=dict)
async def get_task(task_id: str, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    task = await get_task_by_id(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if not _can_read_all(current_user):
        person_id, groups = await _scope(db, current_user)
        if not task_visible_to(task, person_id, groups):
            raise HTTPException(status_code=403, detail="Access denied")
    return prepare_response(task, "Task retrieved successfully")


@router.post("", response_model=dict)
async def create_task_endpoint(task_data: TaskCreate, background: BackgroundTasks, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("tasks:write"))):
    try:
        task = await create_task(db, task_data, current_user.get("personId"), current_user["_id"], display_name(current_user))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    await _notify_assignee(background, db, task, current_user, "New task assigned to you")
    return prepare_response(task, "Task created successfully")


@router.put("/{task_id}", response_model=dict)
async def update_task_endpoint(task_id: str, task_data: TaskUpdate, background: BackgroundTasks, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    task = await get_task_by_id(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    can_write_all = current_user.get("admin") or current_user_has_permission(current_user, "tasks:write")
    if not can_write_all:
        person_id, groups = await _scope(db, current_user)
        if not task_visible_to(task, person_id, groups):
            raise HTTPException(status_code=403, detail="Access denied")
        changes = task_data.model_dump(exclude_unset=True)
        if set(changes) - MEMBER_EDITABLE:
            raise HTTPException(status_code=403, detail="You can only update the status of your tasks")
    try:
        updated_task = await update_task(db, task_id, task_data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if can_write_all and updated_task["assignedToId"] != task["assignedToId"]:
        await _notify_assignee(background, db, updated_task, current_user, "A task has been assigned to you")
    return prepare_response(updated_task, "Task updated successfully")


@router.delete("/{task_id}", response_model=dict)
async def delete_task_endpoint(task_id: str, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("tasks:write"))):
    if not await delete_task(db, task_id):
        raise HTTPException(status_code=404, detail="Task not found")
    return prepare_response({"id": task_id}, "Task deleted successfully")
