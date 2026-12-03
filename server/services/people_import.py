"""Bulk import and bulk update of people and families from a spreadsheet.

Each row is one person.

* A new person gets a member ID from the portal (M0001, M0002, ...).
* A row with a ``memberId`` (or with the same name and birth date as someone in
  the portal) updates that person instead. Only details that are still empty in
  the portal are filled in; nothing the office already entered is overwritten.
* People who share a ``family`` label become one household, using their
  ``role``. When the roles are not known yet the people are still saved and the
  family *waits*: import the file again once the roles are filled in and the
  household is set up then.
* ``parentFamily`` links a married son or daughter to the household they grew
  up in (``originHouseholdId``), like the Marriage page does.

Nothing is invented. Unknown last names, birth dates and wedding dates are saved
empty and shown as missing details; values that cannot be read are kept in the
notes so the office can correct them.
"""

import re
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Any, Dict, Iterable, List, Optional, Tuple

from pydantic import EmailStr, TypeAdapter, ValidationError

from config.database import new_id
from schemas.household import HouseholdCreate
from schemas.person import PersonImport, PersonUpdate
from services.member_id_service import highest_number, normalise_member_id, reserve_member_ids
from utils.helpers import get_current_timestamp

MAX_ROWS = 5000
BATCH_ROWS = 25

HEADER_ALIASES = {
    "memberid": "memberId", "memberno": "memberId", "membernumber": "memberId", "membershipid": "memberId",
    "firstname": "firstName", "first": "firstName", "givenname": "firstName",
    "middlename": "middleName", "middle": "middleName",
    "lastname": "lastName", "last": "lastName", "surname": "lastName", "familyname": "lastName",
    "nickname": "nickName",
    "email": "email", "emailaddress": "email",
    "allowlogin": "allowLogin", "login": "allowLogin", "portalaccess": "allowLogin",
    "phone": "phone", "homephone": "phone", "landline": "phone",
    "mobilephone": "mobilePhone", "mobile": "mobilePhone", "mobilenumber": "mobilePhone", "cell": "mobilePhone",
    "birthdate": "birthDate", "dob": "birthDate", "dateofbirth": "birthDate",
    "weddingdate": "weddingDate", "anniversary": "weddingDate", "marriagedate": "weddingDate",
    "gender": "gender", "sex": "gender",
    "maritalstatus": "maritalStatus", "marital": "maritalStatus",
    "family": "family", "familyid": "family", "familykey": "family", "household": "family", "householdid": "family",
    "role": "role", "familyrole": "role", "relationship": "role",
    "parentfamily": "parentFamily", "parentfamilyid": "parentFamily", "originfamily": "parentFamily", "parentshousehold": "parentFamily",
    "area": "area", "areaid": "area", "zone": "area",
    "groups": "groups", "group": "groups", "ministries": "groups",
    "street": "street", "address": "street", "addressline": "street",
    "city": "city", "town": "city",
    "state": "state",
    "zip": "zip", "pincode": "zip", "pin": "zip", "postalcode": "zip", "postcode": "zip",
    "joindate": "joinDate", "joined": "joinDate", "membersince": "joinDate",
    "notes": "notes", "note": "notes", "remarks": "notes",
}

GENDERS = {"male": "male", "m": "male", "man": "male", "female": "female", "f": "female", "woman": "female"}
MARITAL = {
    "single": "single", "unmarried": "single", "married": "married",
    "widowed": "widowed", "widow": "widowed", "widower": "widowed",
    "divorced": "divorced", "separated": "divorced",
}
ROLES = {
    "head": "head", "headofhousehold": "head", "husband": "head",
    "spouse": "spouse", "wife": "spouse",
    "child": "child", "son": "child", "daughter": "child",
    "parent": "parent", "father": "parent", "mother": "parent", "grandparent": "parent",
    "relative": "relative", "other": "relative",
}
YES = {"yes", "y", "true", "1"}
ROLE_WORDS = "head, spouse, child, parent or relative"
ADDRESS_PARTS = ("street", "city", "state", "zip")
LABELS = {
    "lastName": "last name", "middleName": "middle name", "nickName": "nickname", "gender": "gender",
    "birthDate": "birth date", "weddingDate": "wedding date", "maritalStatus": "marital status",
    "email": "email", "phone": "phone", "mobilePhone": "mobile", "areaId": "area", "notes": "notes",
    "street": "street", "city": "city", "state": "state", "zip": "pincode",
}
_EMAIL = TypeAdapter(EmailStr)


def _key(header: Any) -> str:
    return re.sub(r"[^a-z0-9]", "", str(header or "").lower())


def _text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    text = str(value).strip()
    return text[:-2] if re.fullmatch(r"\d+\.0", text) else text


def _label(value: str) -> str:
    return " ".join(str(value or "").split()).lower()


def _as_date(value: Any) -> Optional[date]:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    return parse_date(value) if isinstance(value, str) else None


def parse_date(value: Any) -> Optional[date]:
    """Reads 2024-01-31, 31-01-2024, 31/01/2024 or 31.01.2024 (day first, as in India)."""
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = _text(value)
    if not text:
        return None
    text = text.split("T")[0].split(" ")[0]
    for pattern, order in ((r"(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})", "ymd"), (r"(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})", "dmy")):
        m = re.fullmatch(pattern, text)
        if m:
            a, b, c = (int(x) for x in m.groups())
            y, mo, d = (a, b, c) if order == "ymd" else (c, b, a)
            try:
                return date(y, mo, d)
            except ValueError:
                return None
    return None


def _full_name(first: str, last: str) -> str:
    return f"{first} {last}".strip()


def _same(a: Any, b: Any) -> bool:
    da, db_ = _as_date(a), _as_date(b)
    if da or db_:
        return da == db_
    return _label(str(a or "")) == _label(str(b or ""))


@dataclass
class Row:
    number: int
    data: Dict[str, str]
    name: str = ""
    member_id: Optional[str] = None
    family: Optional[str] = None
    family_label: str = ""
    parent: Optional[str] = None
    parent_label: str = ""
    role: Optional[str] = None
    role_text: str = ""
    values: Dict[str, Any] = field(default_factory=dict)
    payload: Dict[str, Any] = field(default_factory=dict)
    group_ids: List[str] = field(default_factory=list)
    login_mobile: Optional[str] = None
    errors: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)
    person: Optional[Dict[str, Any]] = None  # already in the portal
    changes: Dict[str, Any] = field(default_factory=dict)
    joins: bool = False  # becomes a member of the unit's household
    origin_id: Optional[str] = None
    parent_unit: Optional[str] = None
    pending_parent: Optional[str] = None  # parent family label to remember until it can be linked
    holds_label: Optional[str] = None  # family label to remember until the family is set up

    @property
    def is_new(self) -> bool:
        return self.person is None

    @property
    def status(self) -> str:
        if self.errors:
            return "error"
        if self.is_new:
            return "ready"
        if self.changes or self.joins or self.origin_id or self.parent_unit or self.holds_label or self.pending_parent or self.group_ids or self.login_mobile:
            return "update"
        return "unchanged"

    def change_list(self) -> List[str]:
        out = [LABELS.get(k, k) for k in self.changes if k != "address"]
        before = (self.person or {}).get("address") or {}
        out += [LABELS[k] for k in ADDRESS_PARTS if (self.changes.get("address") or {}).get(k) and not before.get(k)]
        if self.joins:
            out.append("family")
        if self.origin_id or self.parent_unit:
            out.append("parents' family link")
        if self.group_ids:
            out.append("groups")
        if self.login_mobile:
            out.append("login")
        return list(dict.fromkeys(out))

    def out(self) -> Dict[str, Any]:
        result = {
            "row": self.number, "name": self.name, "family": self.family_label or None,
            "role": self.role, "status": self.status, "errors": self.errors, "warnings": self.warnings,
            "memberId": (self.person or {}).get("memberId"),
        }
        if self.status == "update":
            result["changes"] = self.change_list()
        return result


@dataclass
class Unit:
    """A family (rows with the same family label) or one person without a family."""

    key: str
    rows: List[Row]
    label: str = ""
    is_family: bool = False
    mode: str = "single"  # single | build (new household) | join (household already in the portal) | hold (waits for roles)
    reason: str = ""
    household_id: Optional[str] = None
    household_name: str = ""
    parents: List[str] = field(default_factory=list)

    @property
    def head(self) -> Optional[Row]:
        return next((r for r in self.rows if r.role == "head"), None)

    @property
    def saving(self) -> List[Row]:
        return [r for r in self.rows if r.status in ("ready", "update")]


class ImportContext:
    def __init__(self, people, households, areas, groups, users, can_households: bool, can_logins: bool):
        self.people = people
        self.emails = {p["emailNormalized"]: p["_id"] for p in people if p.get("emailNormalized")}
        self.by_member_id = {p["memberId"]: p for p in people if p.get("memberId")}
        self.by_key: Dict[Tuple[str, str, str], Dict] = {}
        self.by_name: Dict[Tuple[str, str], List[Dict]] = {}
        for p in people:
            self.by_key.setdefault(self.person_key(p.get("firstName"), p.get("lastName"), p.get("birthDate")), p)
            self.by_name.setdefault((_label(p.get("firstName")), _label(p.get("lastName"))), []).append(p)
        self.households_by_id = {h["_id"]: h for h in households}
        self.households_by_name: Dict[str, List[str]] = {}
        for h in households:
            self.households_by_name.setdefault(_label(h.get("name") or ""), []).append(h["_id"])
        self.areas = {**{_label(a.get("name") or ""): a["_id"] for a in areas}, **{a["_id"].lower(): a["_id"] for a in areas}}
        self.groups = {**{_label(g.get("name") or ""): g["_id"] for g in groups}, **{g["_id"].lower(): g["_id"] for g in groups}}
        self.login_mobiles = {u.get("mobileNormalized") for u in users if u.get("mobileNormalized")}
        self.login_people = {u.get("personId") for u in users if u.get("personId")}
        self.can_households = can_households
        self.can_logins = can_logins
        self.highest_member_number = highest_number(people)

    @staticmethod
    def person_key(first: Any, last: Any, birth: Any) -> Tuple[str, str, str]:
        b = _as_date(birth)
        return (_label(str(first or "")), _label(str(last or "")), b.isoformat() if b else "")


def normalise_rows(raw_rows: Iterable[Dict[str, Any]]) -> List[Row]:
    rows: List[Row] = []
    for index, raw in enumerate(raw_rows):
        number = raw.get("_row") if isinstance(raw.get("_row"), int) else index + 2
        data: Dict[str, str] = {}
        for header, value in raw.items():
            if header == "_row":
                continue
            target = HEADER_ALIASES.get(_key(header))
            if target and not data.get(target):
                data[target] = _text(value)
        if any(v for k, v in data.items() if k != "memberId"):
            rows.append(Row(number=number, data=data))
    return rows


def _read_date(row: Row, field_name: str, label: str, notes: List[str], today: date, future_ok: bool = False) -> Optional[date]:
    raw = row.data.get(field_name, "")
    value = parse_date(raw)
    if raw and not value:
        row.warnings.append(f"{label} '{raw}' could not be read, so it is left empty (kept in the notes)")
        notes.append(f"{label} written as: {raw}")
    elif value and value > today and not future_ok:
        row.warnings.append(f"{label} {value.isoformat()} is in the future, so it is left empty (kept in the notes)")
        notes.append(f"{label} written as: {raw}")
        value = None
    return value


def _check_row(row: Row, ctx: ImportContext, today: date) -> None:
    """Reads one row into clean values. Problems that stop a NEW person being saved are added later
    (``_check_new``), because a row that updates someone may leave those columns empty."""
    d = row.data
    notes: List[str] = []
    row.member_id = normalise_member_id(d.get("memberId"))
    first, last = d.get("firstName", ""), d.get("lastName", "")
    row.name = _full_name(first, last) or (row.member_id or f"Row {row.number}")
    row.family_label = d.get("family", "")
    row.family = _label(row.family_label) or None
    row.parent_label = d.get("parentFamily", "")
    row.parent = _label(row.parent_label) or None

    gender_text = d.get("gender", "")
    gender = GENDERS.get(_key(gender_text))
    if gender_text and not gender:
        row.errors.append(f"Gender '{gender_text}' is not male or female")

    birth = _read_date(row, "birthDate", "Birth date", notes, today)

    row.role_text = d.get("role", "")
    row.role = ROLES.get(_key(row.role_text))

    marital_text = d.get("maritalStatus", "")
    marital = MARITAL.get(_key(marital_text))
    if marital_text and not marital:
        row.errors.append(f"Marital status '{marital_text}' is not single, married, widowed or divorced")

    wedding = _read_date(row, "weddingDate", "Wedding date", notes, today)
    if marital and marital != "married" and wedding:
        row.warnings.append("Wedding date left out (not married)")
        wedding = None

    joined = _read_date(row, "joinDate", "Join date", notes, today)

    email = d.get("email", "").strip()
    if email:
        try:
            email = str(_EMAIL.validate_python(email))
        except ValidationError:
            row.warnings.append(f"Email '{email}' is not a valid address, so it is left empty (kept in the notes)")
            notes.append(f"Email written as: {email}")
            email = ""

    area_text = d.get("area", "")
    area_id = ctx.areas.get(_label(area_text)) if area_text else None
    if area_text and not area_id:
        row.warnings.append(f"Area '{area_text}' not found, so it is left empty")

    for name in [g.strip() for g in re.split(r"[;,|]", d.get("groups", "")) if g.strip()]:
        gid = ctx.groups.get(_label(name))
        if gid:
            row.group_ids.append(gid)
        else:
            row.warnings.append(f"Group '{name}' not found, so it is skipped")
    row.group_ids = list(dict.fromkeys(row.group_ids))

    note_text = "\n".join(x for x in [d.get("notes", "").strip(), *notes] if x)
    row.values = {
        "firstName": first, "lastName": last,
        "middleName": d.get("middleName") or None, "nickName": d.get("nickName") or None,
        "email": email or None, "phone": d.get("phone", ""), "mobilePhone": d.get("mobilePhone") or None,
        "birthDate": birth, "weddingDate": wedding, "gender": gender, "maritalStatus": marital,
        "areaId": area_id, "address": {k: d.get(k, "") for k in ADDRESS_PARTS},
        "joinDate": joined, "notes": note_text or None,
    }


def _match_existing(row: Row, ctx: ImportContext) -> None:
    """Finds the person this row is about: by member ID, else by name and birth date."""
    v = row.values
    if row.member_id:
        person = ctx.by_member_id.get(row.member_id)
        if person:
            row.person = person
        else:
            row.errors.append(f"Member ID {row.member_id} is not in the portal. Leave memberId empty for new people")
        return
    if not v["firstName"]:
        return
    key = ctx.person_key(v["firstName"], v["lastName"], v["birthDate"])
    if v["birthDate"] and key in ctx.by_key:
        row.person = ctx.by_key[key]
        return
    same_name = ctx.by_name.get((key[0], key[1]), [])
    suspects = [p for p in same_name if not v["birthDate"] or not p.get("birthDate")]
    if suspects:
        ids = ", ".join(p.get("memberId") or "a person without a member ID" for p in suspects)
        row.errors.append(
            f"May already be in the portal as {ids} (same name, birth date not known). "
            "Put their member ID in the memberId column to update them"
        )


def _check_new(row: Row, ctx: ImportContext, today: date) -> None:
    v = row.values
    if not v["firstName"]:
        row.errors.append("First name is missing")
    if not v["gender"] and not row.data.get("gender"):
        row.errors.append("Gender is missing")
    if not v["maritalStatus"] and not row.data.get("maritalStatus"):
        birth = v["birthDate"]
        age = (today - birth).days // 365 if birth else None
        if row.role == "spouse":
            v["maritalStatus"] = "married"
            row.warnings.append("Marital status set to married (listed as spouse)")
        elif row.role == "child" and age is not None and age < 18:
            v["maritalStatus"] = "single"
        else:
            row.errors.append("Marital status is missing")
    if not v["lastName"]:
        row.warnings.append("Last name not known yet: saved empty, fill it in later")
    if not v["birthDate"]:
        row.warnings.append("Birth date not known yet: saved empty, fill it in later")
    if v["maritalStatus"] == "married" and not v["weddingDate"]:
        row.warnings.append("Wedding date not known yet: saved empty, fill it in later")
    if v["maritalStatus"] != "married":
        v["weddingDate"] = None
    if not v["joinDate"]:
        v["joinDate"] = today
        row.warnings.append("Join date not given, so today's date is used")
    if v["email"] and v["email"].lower() in ctx.emails:
        row.warnings.append(f"Email {v['email']} is already used by someone in the portal, so it is left out (kept in the notes)")
        v["notes"] = "\n".join(x for x in [v["notes"], f"Email written as: {v['email']}"] if x)
        v["email"] = None


def _plan_updates(row: Row, ctx: ImportContext) -> None:
    """Fills only what is still empty in the portal; differences are reported, never overwritten."""
    p, v = row.person or {}, row.values
    fields = ["lastName", "middleName", "nickName", "gender", "birthDate", "email", "phone", "mobilePhone", "areaId", "notes"]
    if (p.get("maritalStatus") or v["maritalStatus"]) == "married":
        fields.append("weddingDate")
    for name in fields:
        new = v.get(name)
        if new in (None, ""):
            continue
        old = p.get(name)
        if old in (None, ""):
            if name == "email" and ctx.emails.get(new.lower(), p["_id"]) != p["_id"]:
                row.warnings.append(f"Email {new} is already used by someone else, so it is left out")
                continue
            row.changes[name] = new
        elif name not in ("notes", "areaId") and not _same(old, new):
            shown = _as_date(old).isoformat() if _as_date(old) else old
            row.warnings.append(f"Kept the portal's {LABELS[name]} ({shown}); the sheet says {new}")
    if v["maritalStatus"] and p.get("maritalStatus") and v["maritalStatus"] != p["maritalStatus"]:
        row.warnings.append(f"Kept the portal's marital status ({p['maritalStatus']}); the sheet says {v['maritalStatus']}")
    address = dict(p.get("address") or {k: "" for k in ADDRESS_PARTS})
    filled = {k: v["address"][k] for k in ADDRESS_PARTS if v["address"].get(k) and not address.get(k)}
    if filled:
        row.changes["address"] = {**{k: address.get(k) or "" for k in ADDRESS_PARTS}, **filled}
    if p.get("groups"):
        row.group_ids = []
    if row.login_mobile and p["_id"] in ctx.login_people:
        row.login_mobile = None


def _check_login(row: Row, ctx: ImportContext) -> None:
    if _key(row.data.get("allowLogin")) not in YES:
        return
    v, p = row.values, row.person or {}
    mobile = "".join(ch for ch in (v.get("mobilePhone") or v.get("phone") or p.get("mobilePhone") or p.get("phone") or "") if ch.isdigit())[-10:]
    if not ctx.can_logins:
        row.warnings.append("Only administrators can create logins, so no login is made")
    elif p and p["_id"] in ctx.login_people:
        return
    elif len(mobile) < 10:
        row.warnings.append("No login made: needs a 10-digit mobile number")
    elif mobile in ctx.login_mobiles:
        row.warnings.append("No login made: this mobile number already has a login")
    else:
        row.login_mobile = mobile
        ctx.login_mobiles.add(mobile)


def _check_in_file_duplicates(rows: List[Row]) -> None:
    emails: Dict[str, int] = {}
    people: Dict[Tuple[str, str, str], int] = {}
    names: Dict[Tuple[str, str], int] = {}
    member_ids: Dict[str, int] = {}
    for row in rows:
        if row.member_id:
            if row.member_id in member_ids:
                row.errors.append(f"Member ID {row.member_id} is also on row {member_ids[row.member_id]}")
            else:
                member_ids[row.member_id] = row.number
        if not row.is_new:
            continue
        email = (row.values.get("email") or "").lower()
        if email:
            if email in emails:
                row.errors.append(f"Email {email} is also on row {emails[email]}")
            else:
                emails[email] = row.number
        key = ImportContext.person_key(row.values["firstName"], row.values["lastName"], row.values["birthDate"])
        if not key[0]:
            continue
        if key[2]:
            if key in people:
                row.errors.append(f"Same name and birth date as row {people[key]}")
            else:
                people[key] = row.number
        elif (key[0], key[1]) in names:
            row.errors.append(f"Same name as row {names[(key[0], key[1])]} and no birth date to tell them apart")
        else:
            names[(key[0], key[1])] = row.number


def _payload(row: Row) -> Dict[str, Any]:
    v = row.values
    return {
        "firstName": v["firstName"], "lastName": v["lastName"] or "",
        "middleName": v["middleName"], "nickName": v["nickName"],
        "email": v["email"], "phone": v["phone"], "mobilePhone": v["mobilePhone"],
        "birthDate": v["birthDate"], "weddingDate": v["weddingDate"],
        "gender": v["gender"], "maritalStatus": v["maritalStatus"],
        "role": row.role or "head", "areaId": v["areaId"], "groups": [],
        "address": dict(v["address"]), "joinDate": v["joinDate"], "isActive": True, "notes": v["notes"],
    }


def _validate_new(row: Row) -> None:
    if row.errors or not row.is_new:
        return
    row.payload = _payload(row)
    try:
        PersonImport(**row.payload)
    except ValidationError as exc:
        for err in exc.errors():
            where = ".".join(str(p) for p in err.get("loc", ()) if p != "__root__")
            message = str(err.get("msg", "Invalid value")).removeprefix("Value error, ")
            row.errors.append(f"{where}: {message}" if where else message)


def _build_units(rows: List[Row]) -> List[Unit]:
    units: Dict[str, Unit] = {}
    for row in rows:
        if row.family:
            key = f"family:{row.family}"
            units.setdefault(key, Unit(key=key, rows=[], label=row.family_label, is_family=True)).rows.append(row)
        else:
            units[f"row:{row.number}"] = Unit(key=f"row:{row.number}", rows=[row])
    return list(units.values())


def _hold(unit: Unit, reason: str) -> None:
    unit.mode, unit.reason = "hold", reason
    for row in unit.rows:
        if row.errors:
            continue
        if row.is_new or (not row.person.get("householdId") and row.person.get("familyLabel") != unit.label):
            row.holds_label = unit.label
        row.warnings.append(
            f"Family {unit.label} is not set up yet: {reason}. Saved now; import the file again "
            "once this is filled in and the family is set up then"
        )


def _person_role(row: Row) -> Optional[str]:
    return row.role or (None if row.is_new else row.person.get("role"))


def _resolve_family(unit: Unit, ctx: ImportContext) -> None:
    if not unit.is_family:
        return
    rows = unit.rows
    in_portal = {r.person.get("householdId") for r in rows if not r.is_new and r.person.get("householdId")}
    if not ctx.can_households:
        return _hold(unit, "you need permission to manage households to set up families")
    if len(in_portal) > 1:
        return _hold(unit, "these people are already in different families in the portal; change that by hand")
    if in_portal:
        household = ctx.households_by_id.get(next(iter(in_portal)))
        if not household:
            return _hold(unit, "their family in the portal was not found")
        unit.mode, unit.household_id, unit.household_name = "join", household["_id"], household.get("name") or ""
        for row in rows:
            if row.errors or (not row.is_new and row.person.get("householdId")):
                continue
            if not row.role:
                row.warnings.append(f"Not added to the family {unit.household_name}: role is missing")
                if row.is_new or not row.person.get("householdId"):
                    row.holds_label = unit.label
            elif row.role == "head" and household.get("headOfHousehold"):
                row.warnings.append(f"Not added to the family {unit.household_name}: it already has a head")
            else:
                row.joins = True
        return
    if len(rows) == 1 and rows[0].role is None and not rows[0].role_text:
        rows[0].role = "head"
    invalid = [r for r in rows if r.role_text and not r.role]
    missing = [r for r in rows if not r.role_text]
    heads = [r for r in rows if r.role == "head"]
    spouses = [r for r in rows if r.role == "spouse"]
    if invalid:
        return _hold(unit, f"role '{invalid[0].role_text}' is not one of {ROLE_WORDS}")
    if missing:
        return _hold(unit, f"role is missing for {len(missing)} of {len(rows)} people")
    if not heads:
        return _hold(unit, "no one is marked as head")
    if len(heads) > 1:
        return _hold(unit, f"{len(heads)} people are marked as head")
    if len(spouses) > 1:
        return _hold(unit, f"{len(spouses)} people are marked as spouse")
    head = heads[0]
    if head.errors:
        return _hold(unit, f"the head ({head.name}, row {head.number}) has a problem")
    for r in (head, *spouses[:1]):
        status = r.values.get("maritalStatus") or (r.person or {}).get("maritalStatus")
        if spouses and status not in (None, "married"):
            return _hold(unit, "head and spouse must both be married")
    unit.mode = "build"
    head_address = head.values["address"] if head.is_new else (head.person.get("address") or {})
    for row in rows:
        if row.errors:
            continue
        row.joins = True
        if row.is_new and not any(row.values["address"].values()):
            row.values["address"] = dict(head_address)


def _resolve_parents(units: List[Unit], ctx: ImportContext) -> None:
    families = {u.key[len("family:"):]: u for u in units if u.is_family}
    for unit in units:
        for row in unit.rows:
            if not row.parent or row.errors:
                continue
            if not row.is_new and row.person.get("originHouseholdId"):
                continue
            if row.family and row.parent == row.family:
                row.warnings.append("Parent family is the same as their own family, so it is left out")
            elif row.parent in families:
                row.parent_unit = f"family:{row.parent}"
                if row.parent_unit not in unit.parents:
                    unit.parents.append(row.parent_unit)
            elif row.parent in ctx.households_by_name or row.parent in {k.lower() for k in ctx.households_by_id}:
                ids = ctx.households_by_name.get(row.parent) or [k for k in ctx.households_by_id if k.lower() == row.parent]
                if len(ids) > 1:
                    row.warnings.append(f"More than one family is called '{row.parent_label}', so the link is left out")
                    row.pending_parent = row.parent_label
                else:
                    row.origin_id = ids[0]
            else:
                row.warnings.append(f"Parent family '{row.parent_label}' is not in this file or the portal, so the link is left out")
                row.pending_parent = row.parent_label


def _ordered(units: List[Unit]) -> List[Unit]:
    """Parents' families first, so a married child can be linked to a household that already exists."""
    by_key = {u.key: u for u in units}
    done: Dict[str, bool] = {}
    order: List[Unit] = []

    def visit(unit: Unit, path: Tuple[str, ...]) -> None:
        if unit.key in done:
            return
        if unit.key in path:
            return
        for parent in unit.parents:
            if parent in by_key:
                visit(by_key[parent], path + (unit.key,))
        if unit.key not in done:
            done[unit.key] = True
            order.append(unit)

    for unit in units:
        visit(unit, ())
    return order


def _link_parent_families(order: List[Unit]) -> None:
    by_key = {u.key: u for u in order}
    for unit in order:
        for row in unit.rows:
            if not row.parent_unit:
                continue
            parent = by_key[row.parent_unit]
            if parent.mode == "join":
                row.origin_id, row.parent_unit = parent.household_id, None
            elif parent.mode != "build":
                row.parent_unit = None
                row.pending_parent = row.parent_label
                row.warnings.append(f"Will be linked to the parents' family {parent.label} once that family is set up")


def _family_name(unit: Unit) -> str:
    if unit.mode == "join":
        return unit.household_name
    head = unit.head
    return f"{head.name} Family" if head else (unit.label or "Family")


def _batches(order: List[Unit]) -> List[List[int]]:
    batches: List[List[int]] = []
    current: List[int] = []
    for unit in order:
        numbers = [r.number for r in unit.saving]
        if not numbers:
            continue
        if current and len(current) + len(numbers) > BATCH_ROWS:
            batches.append(current)
            current = []
        current.extend(numbers)
    if current:
        batches.append(current)
    return batches


async def _load_context(db, can_households: bool, can_logins: bool) -> ImportContext:
    people = await db.people.find({}).to_list(length=None)
    households = await db.households.find({}).to_list(length=None)
    areas = await db.areas.find({}).to_list(length=None)
    groups = await db.groups.find({}).to_list(length=None)
    users = await db.users.find({}).to_list(length=None) if can_logins else []
    return ImportContext(people, households, areas, groups, users, can_households, can_logins)


async def plan_import(db, raw_rows: List[Dict[str, Any]], *, can_households: bool = True, can_logins: bool = True, today: Optional[date] = None) -> Tuple[List[Unit], ImportContext]:
    ctx = await _load_context(db, can_households, can_logins)
    rows = normalise_rows(raw_rows)
    today = today or date.today()
    for row in rows:
        _check_row(row, ctx, today)
        _match_existing(row, ctx)
        _check_login(row, ctx)
        if row.is_new:
            _check_new(row, ctx, today)
        else:
            _plan_updates(row, ctx)
    _check_in_file_duplicates(rows)
    for row in rows:
        _validate_new(row)
    units = _build_units(rows)
    for unit in units:
        _resolve_family(unit, ctx)
    for row in rows:  # the head's address may have been copied in
        if row.is_new and not row.errors:
            row.payload = _payload(row)
    _resolve_parents(units, ctx)
    order = _ordered(units)
    _link_parent_families(order)
    for row in rows:  # nothing to remember if the portal already remembers it
        if not row.is_new and row.pending_parent and row.person.get("parentFamilyLabel") == row.pending_parent:
            row.pending_parent = None
    return order, ctx


def summarise(order: List[Unit]) -> Dict[str, Any]:
    rows = sorted((row.out() for unit in order for row in unit.rows), key=lambda r: r["row"])
    families = []
    for unit in order:
        if not unit.is_family:
            continue
        families.append({
            "label": unit.label, "name": _family_name(unit),
            "status": {"build": "new", "join": "existing", "hold": "waiting"}.get(unit.mode, unit.mode),
            "reason": unit.reason,
            "members": [{"row": r.number, "name": r.name, "role": _person_role(r), "joins": r.joins} for r in unit.rows],
            "parentFamilies": sorted({r.parent_label for r in unit.rows if r.parent_unit or r.origin_id}),
        })
    count = lambda s: sum(1 for r in rows if r["status"] == s)  # noqa: E731
    return {
        "rows": rows,
        "families": families,
        "batches": _batches(order),
        "summary": {
            "total": len(rows), "ready": count("ready"), "update": count("update"), "unchanged": count("unchanged"),
            "errors": count("error"),
            "families": sum(1 for u in order if u.mode == "build" and u.saving),
            "waiting": sum(1 for u in order if u.mode == "hold"),
            "logins": sum(1 for u in order for r in u.saving if r.login_mobile),
            "warnings": sum(len(r["warnings"]) for r in rows),
        },
    }


async def _add_to_groups(db, memberships: Dict[str, List[str]]) -> None:
    if not memberships:
        return
    now = get_current_timestamp()
    by_group: Dict[str, List[str]] = {}
    for pid, gids in memberships.items():
        for gid in gids:
            by_group.setdefault(gid, []).append(pid)
    for gid, pids in by_group.items():
        group = await db.groups.find_one({"_id": gid})
        if not group:
            continue
        members = list(dict.fromkeys([*(group.get("memberIds") or []), *pids]))
        await db.groups.update_one({"_id": gid}, {"$set": {"memberIds": members, "memberCount": len(members), "updatedAt": now}})
    for pid, gids in memberships.items():
        await db.people.update_one({"_id": pid}, {"$set": {"groups": gids, "updatedAt": now}})


async def _update_existing(db, row: Row, household_id: Optional[str], origin: Optional[str]) -> str:
    from services.person_service import update_person

    pid = row.person["_id"]
    changes = dict(row.changes)
    if row.joins and household_id:
        changes.update(householdId=household_id, role=row.role or row.person.get("role") or "relative")
    if origin:
        changes["originHouseholdId"] = origin
    if changes:
        await update_person(db, pid, PersonUpdate(**changes))
    extra: Dict[str, Any] = {}
    unset: Dict[str, str] = {}
    if row.holds_label and not (row.joins and household_id):
        extra["familyLabel"] = row.holds_label
    elif row.joins and household_id and row.person.get("familyLabel"):
        unset["familyLabel"] = ""
    if row.pending_parent and not origin:
        extra["parentFamilyLabel"] = row.pending_parent
    elif origin and row.person.get("parentFamilyLabel"):
        unset["parentFamilyLabel"] = ""
    if extra or unset:
        ops: Dict[str, Any] = {"$set": {**extra, "updatedAt": get_current_timestamp()}}
        if unset:
            ops["$unset"] = unset
        await db.people.update_one({"_id": pid}, ops)
    return pid


async def commit_import(db, raw_rows: List[Dict[str, Any]], *, only: Optional[Iterable[int]] = None, can_households: bool = True, can_logins: bool = True, created_by: Optional[str] = None) -> Dict[str, Any]:
    """Plans the whole file (so every family and parent link is seen), then saves
    the families whose rows are all in ``only`` (all of them when omitted)."""
    from services.household_service import create_household
    from services.person_service import create_person, delete_person
    from services.user_service import upsert_member_account

    order, ctx = await plan_import(db, raw_rows, can_households=can_households, can_logins=can_logins)
    wanted = set(only) if only is not None else None
    chosen = [u for u in order if u.saving and (wanted is None or all(r.number in wanted for r in u.saving))]
    new_rows = sorted((r for u in chosen for r in u.saving if r.is_new), key=lambda r: r.number)
    member_ids = dict(zip((r.number for r in new_rows), await reserve_member_ids(db, len(new_rows), floor=ctx.highest_member_number)))

    created_families: Dict[str, str] = {}
    memberships: Dict[str, List[str]] = {}
    results: Dict[int, Dict[str, Any]] = {}
    people = updated = households = logins = 0

    for unit in order:
        if wanted is not None and not any(r.number in wanted for r in unit.rows):
            continue
        for row in unit.rows:
            results[row.number] = row.out()
        if unit not in chosen:
            continue
        household_id = new_id() if unit.mode == "build" else unit.household_id if unit.mode == "join" else None
        made: List[Tuple[Row, str]] = []
        touched: List[Tuple[Row, str]] = []
        try:
            for row in unit.saving:
                origin = row.origin_id or (created_families.get(row.parent_unit) if row.parent_unit else None)
                if row.is_new:
                    payload = {**row.payload, "originHouseholdId": origin}
                    if row.joins and household_id:
                        payload.update(householdId=household_id, role=row.role)
                    extra = {"familyLabel": row.holds_label, "parentFamilyLabel": None if origin else row.pending_parent}
                    person = await create_person(db, PersonImport(**payload), created_by, member_id=member_ids[row.number], extra=extra)
                    made.append((row, person["id"]))
                else:
                    touched.append((row, await _update_existing(db, row, household_id, origin)))
            ids = {r.number: pid for r, pid in [*made, *touched]}
            joined = [ids[r.number] for r in unit.saving if r.joins]
            if unit.mode == "build" and household_id and joined:
                head = unit.head
                spouse = next((r for r in unit.rows if r.role == "spouse" and r.number in ids and r.joins), None)
                head_values = head.values if head.is_new else {**head.person, "address": head.person.get("address") or {}}
                await create_household(db, HouseholdCreate(
                    name=_family_name(unit),
                    address={k: (head_values.get("address") or {}).get(k) or "" for k in ADDRESS_PARTS},
                    phone=head_values.get("mobilePhone") or head_values.get("phone") or "",
                    email=head_values.get("email"),
                    memberIds=joined,
                    headOfHousehold=ids[head.number],
                    femaleHeadOfHousehold=ids[spouse.number] if spouse else None,
                ), household_id=household_id)
                created_families[unit.key] = household_id
                households += 1
            elif unit.mode == "join" and joined:
                household = await db.households.find_one({"_id": household_id}) or {}
                members = list(dict.fromkeys([*(household.get("memberIds") or []), *joined]))
                await db.households.update_one({"_id": household_id}, {"$set": {"memberIds": members, "updatedAt": get_current_timestamp()}})
        except Exception as exc:  # undo the new people of this family so a re-import starts clean
            for _, pid in made:
                try:
                    await delete_person(db, pid)
                except Exception:
                    pass
            message = str(exc) or exc.__class__.__name__
            for row in unit.rows:
                results[row.number].update(status="error", errors=[*row.errors, f"Could not be saved: {message}"])
            continue
        for row, pid in made:
            people += 1
            results[row.number].update(status="imported", personId=pid, memberId=member_ids[row.number])
        for row, pid in touched:
            updated += 1
            results[row.number].update(status="updated", personId=pid)
        for row, pid in [*made, *touched]:
            if row.group_ids:
                memberships[pid] = row.group_ids
            if row.login_mobile:
                try:
                    await upsert_member_account(db, pid)
                    logins += 1
                except Exception as exc:
                    results[row.number]["warnings"].append(f"No login made: {exc}")

    await _add_to_groups(db, memberships)
    return {
        "rows": [results[k] for k in sorted(results)],
        "families": created_families,
        "summary": {"people": people, "updated": updated, "households": households, "logins": logins},
    }
