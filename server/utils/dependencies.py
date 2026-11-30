from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from config.database import get_database
from config.security import decode_token
from utils.authz import (
    has_any_permission,
    has_any_permissions,
    has_permission,
    is_staff_for_attendance,
    normalize_permissions,
    user_doc_is_admin,
    user_doc_is_volunteer,
)
from utils.helpers import clean_id

security = HTTPBearer(auto_error=False)


def _unauthorized(detail: str = "Invalid authentication credentials") -> HTTPException:
    return HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail, headers={"WWW-Authenticate": "Bearer"})


async def get_db():
    return get_database()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db=Depends(get_db),
):
    if credentials is None or not credentials.credentials:
        raise _unauthorized("Not authenticated")
    payload = decode_token(credentials.credentials)
    if payload is None or payload.get("type") == "refresh":
        raise _unauthorized()
    user_id = clean_id(payload.get("sub"))
    if not user_id:
        raise _unauthorized()
    user = await db.users.find_one({"_id": user_id})
    if user is None or not user.get("isActive", True):
        raise _unauthorized("Your account is no longer active")
    if int(payload.get("tv", 0)) != int(user.get("tokenVersion") or 0):
        raise _unauthorized("Your session has ended. Please sign in again")
    user["personId"] = clean_id(user.get("personId"))
    user["admin"] = user_doc_is_admin(user)
    user["permissions"] = [] if user["admin"] else normalize_permissions(user.get("permissions"))
    user["volunteer"] = not user["admin"] and (has_any_permissions(user) or user_doc_is_volunteer(user))
    return user


async def get_current_admin(current_user: dict = Depends(get_current_user)):
    if not current_user.get("admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions")
    return current_user


async def get_current_admin_or_volunteer(current_user: dict = Depends(get_current_user)):
    if not is_staff_for_attendance(current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions")
    return current_user


def require_admin_or_permissions(*permissions: str):
    async def _dependency(current_user: dict = Depends(get_current_user)):
        if current_user.get("admin") or has_any_permission(current_user, list(permissions)):
            return current_user
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions")

    return _dependency


def current_user_has_permission(current_user: dict, permission: str) -> bool:
    return has_permission(current_user, permission)


def display_name(current_user: dict) -> str:
    return current_user.get("displayName") or f"{current_user.get('firstName', '')} {current_user.get('lastName', '')}".strip() or "Church Office"
