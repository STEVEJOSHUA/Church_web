from fastapi import APIRouter, Depends, HTTPException, Query, status as http_status
from motor.motor_asyncio import AsyncIOMotorDatabase
from schemas.task import TaskCreate, TaskUpdate
from services.task_service import (
    create_task, get_task_by_id, get_all_tasks, update_task, delete_task
)
from utils.dependencies import get_db, get_current_user, get_current_admin
from utils.helpers import prepare_response
from typing import Optional

router = APIRouter()

@router.get("", response_model=dict)
async def list_tasks(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    task_status: Optional[str] = Query(None, alias="status"),
    priority: Optional[str] = Query(None),
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    person_id = current_user.get("personId") if not current_user.get("admin") else None
    
    tasks = await get_all_tasks(db, skip=skip, limit=limit, status=task_status, priority=priority, person_id=person_id)
    return prepare_response(tasks, "Tasks retrieved successfully")

@router.get("/{task_id}", response_model=dict)
async def get_task(
    task_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    task = await get_task_by_id(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    if not current_user.get("admin"):
        person_id = current_user.get("personId")
        task_person_id = str(task.get("assignedToId")) if task.get("assignedToId") else None
        if task_person_id != person_id or task.get("assignedToType") != "person":
            raise HTTPException(status_code=403, detail="Access denied")
    
    return prepare_response(task, "Task retrieved successfully")

@router.post("", response_model=dict)
async def create_task_endpoint(
    task_data: TaskCreate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    try:
        pid = current_user.get("personId")
        if not pid:
            raise HTTPException(
                status_code=http_status.HTTP_400_BAD_REQUEST,
                detail="Administrator account must be linked to a person to create tasks",
            )
        task = await create_task(db, task_data, pid)
        return prepare_response(task, "Task created successfully")
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/{task_id}", response_model=dict)
async def update_task_endpoint(
    task_id: str,
    task_data: TaskUpdate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    task = await get_task_by_id(db, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    if not current_user.get("admin"):
        person_id = current_user.get("personId")
        task_person_id = str(task.get("assignedToId")) if task.get("assignedToId") else None
        if task_person_id != person_id or task.get("assignedToType") != "person":
            raise HTTPException(status_code=403, detail="Access denied")
    
    updated_task = await update_task(db, task_id, task_data)
    return prepare_response(updated_task, "Task updated successfully")

@router.delete("/{task_id}", response_model=dict)
async def delete_task_endpoint(
    task_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    deleted = await delete_task(db, task_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Task not found")
    
    return prepare_response({"id": task_id}, "Task deleted successfully")

