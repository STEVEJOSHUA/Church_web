from fastapi import APIRouter, Depends, HTTPException, status

from schemas.user import UserCreate, UserUpdate
from services import password_service
from services.user_service import count_active_admins, create_user, delete_user, get_user_by_id, list_users, update_user
from utils.dependencies import get_current_admin, get_current_user, get_db
from utils.helpers import prepare_response

router = APIRouter()


@router.get("/me", response_model=dict)
async def get_me(db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    me = await get_user_by_id(db, current_user["_id"])
    if not me:
        raise HTTPException(status_code=404, detail="User not found")
    return prepare_response(me, "OK")


@router.get("", response_model=dict)
async def list_users_endpoint(db=Depends(get_db), _: dict = Depends(get_current_admin)):
    return prepare_response(await list_users(db), "Users retrieved successfully")


@router.get("/passwords", response_model=dict)
async def list_passwords_endpoint(db=Depends(get_db), _: dict = Depends(get_current_admin)):
    users = await list_users(db)
    keys = ("id", "firstName", "lastName", "displayName", "mobile", "email", "role", "isActive", "hasPassword", "passwordTemporary", "passwordUpdatedAt")
    return prepare_response([{k: u.get(k) for k in keys} for u in users], "OK")


@router.get("/passwords/log", response_model=dict)
async def password_log_endpoint(db=Depends(get_db), _: dict = Depends(get_current_admin)):
    return prepare_response(await password_service.recent_access(db), "OK")


@router.post("/passwords/generate-missing", response_model=dict)
async def generate_missing_endpoint(db=Depends(get_db), current_admin: dict = Depends(get_current_admin)):
    count = await password_service.generate_missing(db, current_admin)
    return prepare_response({"created": count}, f"Created {count} temporary password{'s' if count != 1 else ''}")


@router.post("/{user_id}/password/reveal", response_model=dict)
async def reveal_password_endpoint(user_id: str, db=Depends(get_db), current_admin: dict = Depends(get_current_admin)):
    result = await password_service.reveal(db, current_admin, user_id)
    if result is None:
        raise HTTPException(status_code=404, detail="User not found")
    return prepare_response(result, "OK")


@router.post("/{user_id}/password/reset", response_model=dict)
async def reset_password_endpoint(user_id: str, db=Depends(get_db), current_admin: dict = Depends(get_current_admin)):
    result = await password_service.reset(db, current_admin, user_id)
    if result is None:
        raise HTTPException(status_code=404, detail="User not found")
    return prepare_response(result, "A new temporary password was created")


@router.post("", response_model=dict)
async def create_user_endpoint(body: UserCreate, db=Depends(get_db), _: dict = Depends(get_current_admin)):
    try:
        u = await create_user(db, body.model_dump())
        return prepare_response(u, "User created successfully")
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


async def _guard_last_admin(db, target: dict, payload: dict) -> None:
    if not target.get("admin") or not target.get("isActive", True):
        return
    demoting = payload.get("admin") is False or payload.get("isActive") is False
    if demoting and await count_active_admins(db) <= 1:
        raise HTTPException(status_code=400, detail="At least one active administrator is required")


@router.put("/{user_id}", response_model=dict)
async def update_user_endpoint(user_id: str, body: UserUpdate, db=Depends(get_db), current_admin: dict = Depends(get_current_admin)):
    payload = body.model_dump(exclude_unset=True)
    target = await get_user_by_id(db, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target["id"] == current_admin["_id"] and (payload.get("admin") is False or payload.get("isActive") is False):
        raise HTTPException(status_code=400, detail="You cannot remove your own administrator access")
    await _guard_last_admin(db, target, payload)
    try:
        u = await update_user(db, user_id, payload)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    return prepare_response(u, "User updated successfully")


@router.delete("/{user_id}", response_model=dict)
async def delete_user_endpoint(user_id: str, db=Depends(get_db), current_admin: dict = Depends(get_current_admin)):
    target = await get_user_by_id(db, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target["id"] == current_admin["_id"]:
        raise HTTPException(status_code=400, detail="You cannot delete your own account")
    await _guard_last_admin(db, target, {"isActive": False})
    await delete_user(db, user_id)
    return prepare_response({"id": target["id"]}, "User deleted successfully")
