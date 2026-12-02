import logging

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from config.settings import settings
from schemas.auth import OtpRequest, OtpVerifyRequest, PasswordChangeRequest, PasswordLoginRequest, RefreshTokenRequest
from services import password_service
from services.auth_service import _user_payload, create_tokens, refresh_access_token, update_last_login
from services.otp_delivery import console_outbox
from services.otp_service import OtpError, consume_code, find_user, request_code, user_key, verify_code
from utils.client_ip import get_client_ip
from utils.dependencies import get_current_user, get_db
from utils.helpers import clean_id, prepare_response

logger = logging.getLogger(__name__)
router = APIRouter()

PORTALS = ("admin", "user", "volunteer")


def _raise(exc: OtpError):
    headers = {"Retry-After": str(exc.retry_after)} if exc.retry_after else None
    raise HTTPException(status_code=exc.status_code, detail=exc.detail, headers=headers)


def _portal_problem(portal: str, data: dict) -> str | None:
    if portal == "admin" and not data["admin"]:
        return "Please use the Volunteer sign-in for this account" if data.get("permissions") else "Please use the Member sign-in for this account"
    if portal == "volunteer":
        if data["admin"]:
            return "Please use the Administrator sign-in for this account"
        if not data.get("permissions"):
            return "This account is not a volunteer. Please use the Member sign-in"
    if portal == "user":
        if data["admin"]:
            return "Please use the Administrator sign-in for this account"
        if data.get("permissions"):
            return "Please use the Volunteer sign-in for this account"
        if not data.get("person_id"):
            return "This account is not linked to a member record. Please contact the church office"
    return None


@router.post("/{portal}/otp/request", response_model=dict)
async def otp_request(portal: str, body: OtpRequest, request: Request, db=Depends(get_db)):
    if portal not in PORTALS:
        raise HTTPException(status_code=404, detail="Not found")
    try:
        result = await request_code(db, body.identifier, body.channel, get_client_ip(request))
    except OtpError as exc:
        _raise(exc)
    return prepare_response(result, result["message"])


@router.post("/{portal}/otp/verify", response_model=dict)
async def otp_verify(portal: str, body: OtpVerifyRequest, db=Depends(get_db)):
    if portal not in PORTALS:
        raise HTTPException(status_code=404, detail="Not found")
    try:
        user = await verify_code(db, body.identifier, body.code)
    except OtpError as exc:
        _raise(exc)
    person = await db.people.find_one({"_id": user["personId"]}) if clean_id(user.get("personId")) else None
    data = _user_payload(user, person)
    problem = _portal_problem(portal, data)
    if problem:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=problem)
    await consume_code(db, data["user_id"])
    tokens = await create_tokens(data)
    await update_last_login(db, data["user_id"])
    return prepare_response(tokens, "Signed in successfully")


@router.post("/{portal}/password/login", response_model=dict)
async def password_login(portal: str, body: PasswordLoginRequest, request: Request, db=Depends(get_db)):
    if portal not in PORTALS or not settings.PASSWORD_LOGIN_ENABLED:
        raise HTTPException(status_code=404, detail="Not found")
    try:
        user = await password_service.login(db, body.identifier, body.password, get_client_ip(request))
    except OtpError as exc:
        _raise(exc)
    person = await db.people.find_one({"_id": user["personId"]}) if clean_id(user.get("personId")) else None
    data = _user_payload(user, person)
    problem = _portal_problem(portal, data)
    if problem:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=problem)
    tokens = await create_tokens(data)
    tokens["password_temporary"] = bool(user.get("passwordTemporary"))
    await update_last_login(db, data["user_id"])
    return prepare_response(tokens, "Signed in successfully")


@router.post("/password/change", response_model=dict)
async def change_password(body: PasswordChangeRequest, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    try:
        password_service.validate_new_password(body.newPassword)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    await password_service.set_password(db, current_user["_id"], body.newPassword, temporary=False)
    return prepare_response({"changed": True}, "Your password has been changed")


@router.post("/refresh", response_model=dict)
async def refresh_token(refresh_data: RefreshTokenRequest, db=Depends(get_db)):
    tokens = await refresh_access_token(db, refresh_data.refreshToken)
    if not tokens:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
    return prepare_response(tokens, "Token refreshed successfully")


@router.post("/logout", response_model=dict)
async def logout():
    return prepare_response({"message": "Logged out successfully"}, "Logout successful")


if settings.otp_console_mode:

    @router.get("/dev/otp", response_model=dict, include_in_schema=False)
    async def dev_last_otp(identifier: str = Query(...), db=Depends(get_db)):
        user = await find_user(db, identifier)
        code = console_outbox.get(user_key(str(user["_id"]))) if user else None
        if not code:
            raise HTTPException(status_code=404, detail="No code sent")
        return prepare_response({"code": code}, "Development code")
