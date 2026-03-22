from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from schemas.user import UserCreate, UserUpdate
from services.user_service import create_user, get_user_by_id, list_users, update_user
from utils.dependencies import get_db, get_current_user, get_current_admin
from utils.helpers import prepare_response

router = APIRouter()


@router.get("/me", response_model=dict)
async def get_me(
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    uid = str(current_user["_id"])
    me = await get_user_by_id(db, uid)
    if not me:
        raise HTTPException(status_code=404, detail="User not found")
    return prepare_response(me, "OK")


@router.get("", response_model=dict)
async def list_users_endpoint(
    db: AsyncIOMotorDatabase = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    users = await list_users(db)
    return prepare_response(users, "Users retrieved successfully")


@router.post("", response_model=dict)
async def create_user_endpoint(
    body: UserCreate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    try:
        u = await create_user(
            db,
            {
                "email": body.email,
                "password": body.password,
                "admin": body.admin,
                "firstName": body.firstName,
                "lastName": body.lastName,
                "personId": body.personId,
                "isActive": body.isActive,
            },
        )
        return prepare_response(u, "User created successfully")
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.put("/{user_id}", response_model=dict)
async def update_user_endpoint(
    user_id: str,
    body: UserUpdate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    _: dict = Depends(get_current_admin),
):
    try:
        payload = body.model_dump(exclude_unset=True)
        u = await update_user(db, user_id, payload)
        if not u:
            raise HTTPException(status_code=404, detail="User not found")
        return prepare_response(u, "User updated successfully")
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
