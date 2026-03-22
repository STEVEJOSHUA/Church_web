from motor.motor_asyncio import AsyncIOMotorDatabase
from typing import Optional, Dict
from utils.helpers import get_current_timestamp
from schemas.settings import SettingsBase, SettingsUpdate

async def get_settings(db: AsyncIOMotorDatabase) -> Optional[Dict]:
    settings = await db.settings.find_one({})
    if settings:
        settings["id"] = str(settings["_id"])
    return settings

async def update_settings(db: AsyncIOMotorDatabase, settings_data: SettingsUpdate) -> Dict:
    existing = await get_settings(db)
    update_dict = {k: v for k, v in settings_data.model_dump(exclude_unset=True).items() if v is not None}
    update_dict["updatedAt"] = get_current_timestamp()
    
    if existing:
        await db.settings.update_one({"_id": existing["_id"]}, {"$set": update_dict})
    else:
        default_settings = SettingsBase(
            churchName="Grace Community Church",
            contactEmail="info@gracechurch.org",
            phone="(217) 555-0100",
            website="https://gracechurch.org",
            address="100 Church Street, Springfield, IL 62701"
        )
        settings_dict = default_settings.model_dump()
        settings_dict.update(update_dict)
        settings_dict["updatedAt"] = get_current_timestamp()
        await db.settings.insert_one(settings_dict)
    
    return await get_settings(db)

