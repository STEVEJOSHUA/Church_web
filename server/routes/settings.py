from fastapi import APIRouter, Depends

from schemas.settings import SettingsUpdate
from services.settings_service import get_settings, update_settings
from utils.dependencies import get_current_admin, get_current_user, get_db
from utils.helpers import prepare_response

router = APIRouter()


@router.get("", response_model=dict)
async def get_settings_endpoint(db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    return prepare_response(await get_settings(db), "Settings retrieved successfully")


@router.get("/public", response_model=dict)
async def get_public_settings(db=Depends(get_db)):
    data = await get_settings(db)
    public_keys = ("churchName", "serviceTimes", "contactEmail", "phone", "address")
    return prepare_response({k: data.get(k) for k in public_keys}, "OK")


@router.put("", response_model=dict)
async def update_settings_endpoint(settings_data: SettingsUpdate, db=Depends(get_db), current_user: dict = Depends(get_current_admin)):
    return prepare_response(await update_settings(db, settings_data), "Settings updated successfully")
