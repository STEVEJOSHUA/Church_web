from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from config.settings import settings
from services.notification_service import count_user_subscriptions, remove_subscription, save_subscription, send_notification
from utils.dependencies import get_current_admin, get_current_user, get_db
from utils.helpers import prepare_response

router = APIRouter()


class SubscriptionKeys(BaseModel):
    p256dh: str = Field(..., min_length=10, max_length=512)
    auth: str = Field(..., min_length=8, max_length=256)


class SubscriptionBody(BaseModel):
    endpoint: str = Field(..., min_length=10, max_length=2048)
    keys: SubscriptionKeys


class UnsubscribeBody(BaseModel):
    endpoint: str = Field(..., min_length=10, max_length=2048)


class BroadcastBody(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)
    body: str = Field(..., min_length=1, max_length=240)


@router.get("/config", response_model=dict)
async def push_config():
    return prepare_response({"enabled": settings.push_enabled, "publicKey": settings.VAPID_PUBLIC_KEY if settings.push_enabled else None}, "OK")


@router.get("/status", response_model=dict)
async def push_status(db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    return prepare_response({"enabled": settings.push_enabled, "devices": await count_user_subscriptions(db, current_user["_id"])}, "OK")


@router.post("/subscribe", response_model=dict)
async def subscribe(body: SubscriptionBody, request: Request, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    if not settings.push_enabled:
        raise HTTPException(status_code=503, detail="Push notifications are not configured on the server")
    if not body.endpoint.startswith("https://"):
        raise HTTPException(status_code=400, detail="Invalid push endpoint")
    result = await save_subscription(db, current_user, body.model_dump(), request.headers.get("user-agent"))
    return prepare_response(result, "Notifications enabled on this device")


@router.post("/unsubscribe", response_model=dict)
async def unsubscribe(body: UnsubscribeBody, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    await remove_subscription(db, current_user, body.endpoint)
    return prepare_response({"endpoint": body.endpoint}, "Notifications disabled on this device")


@router.post("/test", response_model=dict)
async def send_test(db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    result = await send_notification(db, {"user_ids": [current_user["_id"]]}, "Notifications are working", "You will receive church updates on this device.", "dashboard", "test")
    if not result["sent"]:
        raise HTTPException(status_code=400, detail="No device received the notification. Enable notifications on this device first.")
    return prepare_response(result, "Test notification sent")


@router.post("/broadcast", response_model=dict)
async def broadcast(body: BroadcastBody, db=Depends(get_db), current_admin: dict = Depends(get_current_admin)):
    result = await send_notification(db, {"all": True}, body.title, body.body, "announcements", "broadcast")
    return prepare_response(result, f"Sent to {result['sent']} device(s)")
