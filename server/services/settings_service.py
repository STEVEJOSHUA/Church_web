from typing import Dict

from schemas.settings import SettingsUpdate
from utils.helpers import get_current_timestamp

SETTINGS_ID = "church"

DEFAULT_SETTINGS = {
    "churchName": "",
    "contactEmail": None,
    "phone": "",
    "address": "",
    "serviceTimes": [],
}


def _public_settings(doc: Dict) -> Dict:
    out = {**DEFAULT_SETTINGS, **dict(doc)}
    out["id"] = SETTINGS_ID
    out.pop("_id", None)
    return out


async def get_settings(db) -> Dict:
    doc = await db.settings.find_one({"_id": SETTINGS_ID})
    return _public_settings(doc or {})


async def update_settings(db, settings_data: SettingsUpdate) -> Dict:
    update_dict = {k: v for k, v in settings_data.model_dump(exclude_unset=True).items() if v is not None or k == "contactEmail"}
    update_dict["updatedAt"] = get_current_timestamp()
    await db.settings.update_one({"_id": SETTINGS_ID}, {"$set": update_dict}, upsert=True)
    return await get_settings(db)
