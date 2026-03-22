from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from schemas.auth import LoginRequest, RefreshTokenRequest
from services.auth_service import (
    authenticate_by_email_password,
    create_tokens,
    refresh_access_token,
    update_last_login,
)
from utils.dependencies import get_db
from utils.helpers import prepare_response
import logging

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/admin/login", response_model=dict)
async def admin_login(login_data: LoginRequest, db: AsyncIOMotorDatabase = Depends(get_db)):
    user_data = await authenticate_by_email_password(db, login_data.email, login_data.password)

    if not user_data:
        logger.warning(f"Admin login failed for email: {login_data.email}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if not user_data["admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is not an administrator",
        )

    tokens = await create_tokens(user_data)
    await update_last_login(db, user_data["user_id"])
    logger.info(f"Admin login successful: {login_data.email}")

    return prepare_response(tokens, "Login successful")


@router.post("/user/login", response_model=dict)
async def user_login(login_data: LoginRequest, db: AsyncIOMotorDatabase = Depends(get_db)):
    user_data = await authenticate_by_email_password(db, login_data.email, login_data.password)

    if not user_data:
        logger.warning(f"User login failed for email: {login_data.email}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if user_data["admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Use the administrator sign-in for this account",
        )

    if not user_data.get("person_id"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Member account is not linked to a person record",
        )

    tokens = await create_tokens(user_data)
    await update_last_login(db, user_data["user_id"])
    logger.info(f"User login successful: {login_data.email}")

    return prepare_response(tokens, "Login successful")


@router.post("/refresh", response_model=dict)
async def refresh_token(refresh_data: RefreshTokenRequest, db: AsyncIOMotorDatabase = Depends(get_db)):
    tokens = await refresh_access_token(db, refresh_data.refreshToken)

    if not tokens:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    return prepare_response(tokens, "Token refreshed successfully")


@router.post("/logout", response_model=dict)
async def logout():
    return prepare_response({"message": "Logged out successfully"}, "Logout successful")
