from pathlib import Path
from typing import List, Optional
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import Field

from config.settings import settings
from schemas.person import PersonCreate, PersonUpdate
from schemas.user import PortalAccountRequest
from services.person_service import (
    create_person,
    delete_person,
    email_in_use,
    get_all_people,
    get_people_by_household,
    get_person_by_id,
    update_person,
)
from services.user_service import get_user_by_person_id, upsert_member_account
from utils.dependencies import current_user_has_permission, get_current_user, get_db, require_admin_or_permissions
from utils.helpers import prepare_paginated_response, prepare_response

router = APIRouter()

MEMBER_EDITABLE_FIELDS = frozenset({"firstName", "lastName", "middleName", "nickName", "email", "phone", "mobilePhone", "address", "avatar"})
PRIVATE_PREFIX = "private://"


class PersonCreateRequest(PersonCreate):
    portalPassword: Optional[str] = Field(None, min_length=8, max_length=200)


def _can_read_all(user: dict) -> bool:
    return bool(
        user.get("admin")
        or current_user_has_permission(user, "people:read")
        or current_user_has_permission(user, "attendance:read")
        or current_user_has_permission(user, "attendance:write")
    )


def _can_write_all(user: dict) -> bool:
    return bool(user.get("admin") or current_user_has_permission(user, "people:write"))


async def _assert_can_view(db, current_user: dict, person: dict) -> None:
    if _can_read_all(current_user):
        return
    own_id = current_user.get("personId")
    if not own_id:
        raise HTTPException(status_code=403, detail="Access denied")
    if person["id"] == own_id:
        return
    own = await get_person_by_id(db, own_id)
    if not own or not own.get("householdId") or own.get("householdId") != person.get("householdId"):
        raise HTTPException(status_code=403, detail="Access denied")


def certificate_path(reference: Optional[str]) -> Optional[Path]:
    if not reference:
        return None
    if reference.startswith(PRIVATE_PREFIX):
        name = reference[len(PRIVATE_PREFIX):]
        root = Path(settings.PRIVATE_UPLOAD_DIR)
    else:
        name = Path(urlparse(reference).path or reference).name
        root = Path(settings.UPLOAD_DIR)
    if not name or "/" in name or "\\" in name or ".." in name:
        return None
    return root / name


@router.get("", response_model=dict)
async def list_people(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=5000),
    household_id: Optional[str] = Query(None, alias="householdId"),
    household_ids: Optional[List[str]] = Query(None, alias="householdIds"),
    group_id: Optional[str] = Query(None, alias="groupId"),
    group_ids: Optional[List[str]] = Query(None, alias="groupIds"),
    area_id: Optional[str] = Query(None, alias="areaId"),
    area_ids: Optional[List[str]] = Query(None, alias="areaIds"),
    gender: Optional[str] = Query(None),
    genders: Optional[List[str]] = Query(None),
    marital_status: Optional[str] = Query(None, alias="maritalStatus"),
    marital_statuses: Optional[List[str]] = Query(None, alias="maritalStatuses"),
    role: Optional[str] = Query(None),
    roles: Optional[List[str]] = Query(None),
    is_active: Optional[List[bool]] = Query(None, alias="isActive"),
    search: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    db=Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if _can_read_all(current_user):
        filters = {
            "search": (search or q or "").strip() or None,
            "householdIds": household_ids,
            "householdId": None if household_ids else household_id,
            "groupIds": group_ids,
            "groupId": None if group_ids else group_id,
            "areaIds": area_ids,
            "areaId": None if area_ids else area_id,
            "genders": genders,
            "gender": None if genders else gender,
            "maritalStatuses": marital_statuses,
            "maritalStatus": None if marital_statuses else marital_status,
            "roles": roles,
            "role": None if roles else role,
            "isActive": is_active[0] if is_active and len(is_active) == 1 else None,
        }
        people, total = await get_all_people(db, skip=skip, limit=limit, filters={k: v for k, v in filters.items() if v is not None})
        return prepare_paginated_response(people, total, skip, limit, "People retrieved successfully")
    person = await get_person_by_id(db, current_user.get("personId"))
    if not person:
        return prepare_response([], "Person not found")
    people = await get_people_by_household(db, person["householdId"]) if person.get("householdId") else [person]
    return prepare_response(people, "Household members retrieved successfully")


@router.get("/{person_id}", response_model=dict)
async def get_person(person_id: str, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    person = await get_person_by_id(db, person_id)
    if not person:
        raise HTTPException(status_code=404, detail="Person not found")
    await _assert_can_view(db, current_user, person)
    if current_user.get("admin"):
        account = await get_user_by_person_id(db, person["id"])
        person["portalAccount"] = {"id": account["id"], "mobile": account["mobile"], "isActive": account["isActive"], "role": account["role"]} if account else None
    return prepare_response(person, "Person retrieved successfully")


@router.get("/{person_id}/baptism-certificate")
async def download_baptism_certificate(person_id: str, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    person = await get_person_by_id(db, person_id)
    if not person:
        raise HTTPException(status_code=404, detail="Person not found")
    if not (current_user.get("admin") or current_user_has_permission(current_user, "people:read")) and person["id"] != current_user.get("personId"):
        raise HTTPException(status_code=403, detail="Access denied")
    file_path = certificate_path(person.get("baptismCertificate"))
    if not file_path or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Baptism certificate not available")
    suffix = file_path.suffix.lower()
    media = {".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}.get(suffix, "application/octet-stream")
    return FileResponse(file_path, media_type=media, filename=f"baptism-certificate-{person['firstName']}-{person['lastName']}{suffix}".replace(" ", "-"))


@router.post("", response_model=dict)
async def create_person_endpoint(body: PersonCreateRequest, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("people:write"))):
    if await email_in_use(db, body.email):
        raise HTTPException(status_code=400, detail="A person with this email already exists")
    portal_password = body.portalPassword
    if portal_password and not current_user.get("admin"):
        raise HTTPException(status_code=403, detail="Only administrators can create login accounts")
    person_data = PersonCreate(**body.model_dump(exclude={"portalPassword"}))
    try:
        person = await create_person(db, person_data, current_user["_id"])
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if portal_password:
        try:
            account = await upsert_member_account(db, person["id"], portal_password)
        except ValueError as e:
            await delete_person(db, person["id"])
            raise HTTPException(status_code=400, detail=f"Login account could not be created: {e}")
        person["portalAccount"] = {"id": account["id"], "mobile": account["mobile"], "isActive": account["isActive"], "role": account["role"]}
    return prepare_response(person, "Person created successfully")


@router.put("/{person_id}", response_model=dict)
async def update_person_endpoint(person_id: str, person_data: PersonUpdate, db=Depends(get_db), current_user: dict = Depends(get_current_user)):
    existing = await get_person_by_id(db, person_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Person not found")
    can_write_all = _can_write_all(current_user)
    if not can_write_all and existing["id"] != current_user.get("personId"):
        raise HTTPException(status_code=403, detail="You can only update your own profile")
    if not can_write_all:
        raw = person_data.model_dump(exclude_unset=True)
        person_data = PersonUpdate(**{k: v for k, v in raw.items() if k in MEMBER_EDITABLE_FIELDS})
    if person_data.email and await email_in_use(db, person_data.email, existing["id"]):
        raise HTTPException(status_code=400, detail="A person with this email already exists")
    try:
        person = await update_person(db, existing["id"], person_data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return prepare_response(person, "Person updated successfully")


@router.put("/{person_id}/portal-account", response_model=dict)
async def upsert_portal_account(person_id: str, body: PortalAccountRequest, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions())):
    if not current_user.get("admin"):
        raise HTTPException(status_code=403, detail="Only administrators can manage login accounts")
    person = await get_person_by_id(db, person_id)
    if not person:
        raise HTTPException(status_code=404, detail="Person not found")
    try:
        account = await upsert_member_account(db, person["id"], body.password, body.mobile)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return prepare_response(account, "Login account saved" if account else "No login account to update")


@router.delete("/{person_id}", response_model=dict)
async def delete_person_endpoint(person_id: str, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("people:write"))):
    if person_id == current_user.get("personId"):
        raise HTTPException(status_code=400, detail="You cannot delete your own member record")
    try:
        deleted = await delete_person(db, person_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not deleted:
        raise HTTPException(status_code=404, detail="Person not found")
    return prepare_response({"id": person_id}, "Person deleted successfully")
