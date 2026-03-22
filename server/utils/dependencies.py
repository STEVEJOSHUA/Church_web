from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from config.database import get_database
from config.security import decode_token
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from utils.authz import user_doc_is_admin

security = HTTPBearer()


async def get_db() -> AsyncIOMotorDatabase:
    return get_database()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    token = credentials.credentials
    payload = decode_token(token)

    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    pid = user.get("personId")
    if pid is None or pid == "" or (isinstance(pid, str) and pid.strip().lower() == "none"):
        user["personId"] = None
    else:
        user["personId"] = str(pid)
    user["admin"] = user_doc_is_admin(user)
    return user


async def get_current_admin(current_user: dict = Depends(get_current_user)):
    if not current_user.get("admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions",
        )
    return current_user


async def get_current_user_role(current_user: dict = Depends(get_current_user)):
    return "admin" if current_user.get("admin") else "user"
