from typing import Any, Dict, List, Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel, Field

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
from services.member_id_service import assign_missing_member_ids
from services.people_import import MAX_ROWS, commit_import, plan_import, summarise
from services.storage import read as read_stored_file
from services.storage import suffix_of
from services.user_service import get_user_by_person_id, upsert_member_account
from utils.dependencies import current_user_has_permission, get_current_user, get_db, require_admin_or_permissions
from utils.helpers import prepare_paginated_response, prepare_response

router = APIRouter()

MEMBER_EDITABLE_FIELDS = frozenset({"firstName", "lastName", "middleName", "nickName", "email", "phone", "mobilePhone", "address", "avatar"})


class PersonCreateRequest(PersonCreate):
    portalAccess: bool = False


class PeopleImportRequest(BaseModel):
    rows: List[Dict[str, Any]] = Field(..., max_length=MAX_ROWS)
    commit: bool = False
    only: Optional[List[int]] = None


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


@router.post("/import", response_model=dict)
async def import_people(body: PeopleImportRequest, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("people:write"))):
    """Checks a spreadsheet (commit=false) or saves it (commit=true, optionally only some rows)."""
    access = {
        "can_households": bool(current_user.get("admin") or current_user_has_permission(current_user, "households:write")),
        "can_logins": bool(current_user.get("admin")),
    }
    if body.commit:
        result = await commit_import(db, body.rows, only=body.only, created_by=current_user["_id"], **access)
        return prepare_response(result, f"Imported {result['summary']['people']} people")
    order, _ = await plan_import(db, body.rows, **access)
    return prepare_response(summarise(order), "Import checked")


@router.post("/member-ids/assign", response_model=dict)
async def assign_member_ids(db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("people:write"))):
    """Gives a member ID to everyone who has none yet (people added before member IDs existed)."""
    assigned = await assign_missing_member_ids(db)
    return prepare_response({"assigned": assigned}, f"Gave member IDs to {len(assigned)} people")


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
    reference = person.get("baptismCertificate")
    data = await read_stored_file(reference)
    if data is None:
        raise HTTPException(status_code=404, detail="Baptism certificate not available")
    suffix = suffix_of(reference)
    media = {".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}.get(suffix, "application/octet-stream")
    filename = f"baptism-certificate-{person['firstName']}-{person['lastName']}{suffix}".replace(" ", "-")
    disposition = f"attachment; filename=\"baptism-certificate{suffix}\"; filename*=UTF-8''{quote(filename)}"
    return Response(content=data, media_type=media, headers={"Content-Disposition": disposition, "Cache-Control": "private, no-store"})


@router.post("", response_model=dict)
async def create_person_endpoint(body: PersonCreateRequest, db=Depends(get_db), current_user: dict = Depends(require_admin_or_permissions("people:write"))):
    if await email_in_use(db, body.email):
        raise HTTPException(status_code=400, detail="A person with this email already exists")
    portal_access = body.portalAccess
    if portal_access and not current_user.get("admin"):
        raise HTTPException(status_code=403, detail="Only administrators can create login accounts")
    person_data = PersonCreate(**body.model_dump(exclude={"portalAccess"}))
    try:
        person = await create_person(db, person_data, current_user["_id"])
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    if portal_access:
        try:
            account = await upsert_member_account(db, person["id"])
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
        account = await upsert_member_account(db, person["id"], body.mobile)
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
