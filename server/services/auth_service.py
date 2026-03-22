from motor.motor_asyncio import AsyncIOMotorDatabase
from config.security import verify_password, create_access_token, create_refresh_token, decode_token
from datetime import timedelta
from config.settings import settings
from bson import ObjectId
from typing import Optional, Dict
import logging
from utils.authz import user_doc_is_admin

logger = logging.getLogger(__name__)


async def authenticate_by_email_password(
    db: AsyncIOMotorDatabase, email: str, password: str
) -> Optional[Dict]:
    user = await db.users.find_one({"email": email, "isActive": True})

    if not user:
        logger.warning(f"Authentication failed: User not found or inactive - email: {email}")
        return None

    if not verify_password(password, user.get("passwordHash")):
        logger.warning(f"Authentication failed: Invalid password - email: {email}")
        return None

    logger.info(f"User authenticated successfully - email: {email}")

    person = None
    if user.get("personId"):
        person = await db.people.find_one({"_id": user["personId"]})

    pid = user.get("personId")
    if pid is None or pid == "" or (isinstance(pid, str) and pid.strip().lower() == "none"):
        pid_str = None
    else:
        pid_str = str(pid)

    return {
        "user_id": str(user["_id"]),
        "email": user["email"],
        "admin": user_doc_is_admin(user),
        "person_id": pid_str,
        "person": person,
    }


async def create_tokens(user_data: Dict) -> Dict:
    access_token_expires = timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={
            "sub": user_data["user_id"],
            "email": user_data["email"],
            "admin": user_data["admin"],
        },
        expires_delta=access_token_expires,
    )
    refresh_token = create_refresh_token(
        data={"sub": user_data["user_id"], "admin": user_data["admin"]}
    )

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "admin": user_data["admin"],
        "user_id": user_data["user_id"],
        "person_id": user_data.get("person_id"),
    }


async def refresh_access_token(db: AsyncIOMotorDatabase, refreshToken: str) -> Optional[Dict]:
    payload = decode_token(refreshToken)

    if payload is None or payload.get("type") != "refresh":
        return None

    user_id = payload.get("sub")
    if user_id is None:
        return None

    user = await db.users.find_one({"_id": ObjectId(user_id), "isActive": True})
    if user is None:
        return None

    pid = user.get("personId")
    user_data = {
        "user_id": str(user["_id"]),
        "email": user["email"],
        "admin": user_doc_is_admin(user),
        "person_id": str(pid) if pid is not None else None,
    }

    return await create_tokens(user_data)


async def update_last_login(db: AsyncIOMotorDatabase, user_id: str):
    from utils.helpers import get_current_timestamp

    await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"lastLogin": get_current_timestamp()}},
    )
