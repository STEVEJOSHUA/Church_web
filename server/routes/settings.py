from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase
from schemas.settings import SettingsUpdate
from services.settings_service import get_settings, update_settings
from utils.dependencies import get_db, get_current_admin
from utils.helpers import prepare_response

router = APIRouter()

@router.get("", response_model=dict)
async def get_settings_endpoint(
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    settings = await get_settings(db)
    if not settings:
        from services.settings_service import update_settings
        from schemas.settings import SettingsBase
        default = SettingsBase(
            churchName="Grace Community Church",
            contactEmail="info@gracechurch.org",
            phone="(217) 555-0100",
            website="https://gracechurch.org",
            address="100 Church Street, Springfield, IL 62701"
        )
        settings = await update_settings(db, SettingsUpdate(**default.model_dump()))
    
    return prepare_response(settings, "Settings retrieved successfully")

@router.put("", response_model=dict)
async def update_settings_endpoint(
    settings_data: SettingsUpdate,
    db: AsyncIOMotorDatabase = Depends(get_db),
    current_user: dict = Depends(get_current_admin)
):
    settings = await update_settings(db, settings_data)
    return prepare_response(settings, "Settings updated successfully")

