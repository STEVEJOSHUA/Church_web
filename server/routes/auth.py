import logging

from fastapi import APIRouter, Depends, HTTPException, Request, status

from config.security import verify_password
from config.settings import settings
from schemas.auth import ChangePasswordRequest, LoginRequest, RefreshTokenRequest
from services.auth_service import _user_payload, authenticate_by_mobile_password, create_tokens, refresh_access_token, update_last_login
from services.user_service import update_user
from utils.dependencies import get_current_user, get_db
from utils.helpers import prepare_response
from utils.rate_limit import SlidingWindowLimiter

logger = logging.getLogger(__name__)
router = APIRouter()
login_limiter = SlidingWindowLimiter(settings.LOGIN_MAX_ATTEMPTS, settings.LOGIN_WINDOW_SECONDS)


def _limiter_key(request: Request, identifier: str) -> str:
    client = request.client.host if request.client else "unknown"
    normalized = identifier.strip().lower() if "@" in identifier else "".join(ch for ch in identifier if ch.isdigit())
    return f"{client}|{normalized}"


async def _login(request: Request, login_data: LoginRequest, db, portal: str):
    key = _limiter_key(request, login_data.mobile)
    wait = login_limiter.retry_after(key)
    if wait:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many sign-in attempts. Please try again in {max(1, wait // 60 or 1)} minute(s).",
            headers={"Retry-After": str(wait)},
        )
    user_data = await authenticate_by_mobile_password(db, login_data.mobile, login_data.password)
    if not user_data:
        login_limiter.record_failure(key)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid mobile number or password")
    if portal == "admin" and not user_data["admin"]:
        detail = "Please use the Volunteer sign-in for this account" if user_data.get("permissions") else "Please use the Member sign-in for this account"
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=detail)
    if portal == "volunteer":
        if user_data["admin"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Please use the Administrator sign-in for this account")
        if not user_data.get("permissions"):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This account is not a volunteer. Please use the Member sign-in")
    if portal == "user":
        if user_data["admin"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Please use the Administrator sign-in for this account")
        if user_data.get("permissions"):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Please use the Volunteer sign-in for this account")
        if not user_data.get("person_id"):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This account is not linked to a member record. Please contact the church office")
    login_limiter.reset(key)
    tokens = await create_tokens(user_data)
    await update_last_login(db, user_data["user_id"])
    return prepare_response(tokens, "Login successful")


@router.post("/admin/login", response_model=dict)
async def admin_login(request: Request, login_data: LoginRequest, db=Depends(get_db)):
    return await _login(request, login_data, db, "admin")


@router.post("/user/login", response_model=dict)
async def user_login(request: Request, login_data: LoginRequest, db=Depends(get_db)):
    return await _login(request, login_data, db, "user")


@router.post("/volunteer/login", response_model=dict)
async def volunteer_login(request: Request, login_data: LoginRequest, db=Depends(get_db)):
    return await _login(request, login_data, db, "volunteer")


@router.post("/refresh", response_model=dict)
async def refresh_token(refresh_data: RefreshTokenRequest, db=Depends(get_db)):
    tokens = await refresh_access_token(db, refresh_data.refreshToken)
    if not tokens:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
    return prepare_response(tokens, "Token refreshed successfully")


@router.post("/change-password", response_model=dict)
async def change_password(body: ChangePasswordRequest, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    if not verify_password(body.currentPassword, current_user.get("passwordHash") or ""):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
    if body.currentPassword == body.newPassword:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="New password must be different from the current password")
    try:
        await update_user(db, current_user["_id"], {"password": body.newPassword})
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    fresh = await db.users.find_one({"_id": current_user["_id"]})
    tokens = await create_tokens(_user_payload(fresh))
    return prepare_response(tokens, "Password changed successfully")


@router.post("/logout", response_model=dict)
async def logout():
    return prepare_response({"message": "Logged out successfully"}, "Logout successful")
