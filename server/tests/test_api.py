import asyncio
import json
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

ADMIN_MOBILE = "9000000000"
TODAY = date.today()


def person_payload(first, last, email=None, mobile=None, **extra):
    data = {
        "firstName": first,
        "lastName": last,
        "email": email,
        "phone": mobile or "",
        "mobilePhone": mobile,
        "birthDate": "1990-01-15",
        "gender": extra.pop("gender", "male"),
        "maritalStatus": extra.pop("maritalStatus", "single"),
        "role": extra.pop("role", "relative"),
        "address": {"street": "1 Main St", "city": "Chennai", "state": "TN", "zip": "600001"},
        "joinDate": TODAY.isoformat(),
    }
    data.update(extra)
    return data


def event_payload(title, start=None, end=None, **extra):
    start = start or (TODAY + timedelta(days=7))
    end = end or start
    data = {
        "title": title,
        "description": "Gathering",
        "startDate": start.isoformat(),
        "endDate": end.isoformat(),
        "startTime": "10:00",
        "endTime": "12:00",
        "location": {"name": "Main Hall", "address": "1 Main St", "city": "Chennai", "state": "TN"},
        "category": "worship",
        "isPublic": True,
        "status": "upcoming",
    }
    data.update(extra)
    return data


@pytest.fixture()
def client(aws):
    from main import app
    from services.user_service import create_user
    from config import database

    with TestClient(app) as c:
        asyncio.run(create_user(database.get_database(), {"mobile": ADMIN_MOBILE, "admin": True, "firstName": "Office", "lastName": "Admin"}))
        yield c


def request_code(client, identifier, portal="admin", **extra):
    r = client.post(f"/api/auth/{portal}/otp/request", json={"identifier": identifier, **extra})
    assert r.status_code == 200, r.text
    got = client.get("/api/auth/dev/otp", params={"identifier": identifier})
    return got.json()["data"]["code"] if got.status_code == 200 else None


def otp_login(client, identifier, portal="admin"):
    code = request_code(client, identifier, portal)
    return client.post(f"/api/auth/{portal}/otp/verify", json={"identifier": identifier, "code": code or "000000"})


def login(client, identifier, portal="admin"):
    r = otp_login(client, identifier, portal)
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['data']['access_token']}"}


@pytest.fixture()
def admin(client):
    return login(client, ADMIN_MOBILE)


def make_member(client, admin, first="Mary", mobile="9111111111", **extra):
    body = person_payload(first, "Member", f"{first.lower()}@example.com", mobile, portalAccess=True, **extra)
    r = client.post("/api/people", json=body, headers=admin)
    assert r.status_code == 200, r.text
    person = r.json()["data"]
    return person, login(client, mobile, "user")


def test_health(client):
    assert client.get("/health").json() == {"status": "healthy"}
    assert client.get("/api/health").status_code == 200


def test_otp_wrong_code_lockout_and_single_use(client):
    code = request_code(client, ADMIN_MOBILE)
    wrong = "111111" if code != "111111" else "222222"
    r = client.post("/api/auth/admin/otp/verify", json={"identifier": ADMIN_MOBILE, "code": wrong})
    assert r.status_code == 401 and "4 attempts left" in r.json()["detail"]
    assert client.post("/api/auth/user/otp/verify", json={"identifier": ADMIN_MOBILE, "code": code}).status_code == 403
    ok = client.post("/api/auth/admin/otp/verify", json={"identifier": "+91 " + ADMIN_MOBILE, "code": code})
    assert ok.status_code == 200 and ok.json()["data"]["admin"] is True
    assert client.post("/api/auth/admin/otp/verify", json={"identifier": ADMIN_MOBILE, "code": code}).status_code == 401
    code = request_code(client, ADMIN_MOBILE)
    for _ in range(4):
        client.post("/api/auth/admin/otp/verify", json={"identifier": ADMIN_MOBILE, "code": wrong})
    assert client.post("/api/auth/admin/otp/verify", json={"identifier": ADMIN_MOBILE, "code": wrong}).status_code == 429
    assert client.post("/api/auth/admin/otp/verify", json={"identifier": ADMIN_MOBILE, "code": code}).status_code == 401


def test_otp_unknown_account_is_indistinguishable(client):
    known = client.post("/api/auth/admin/otp/request", json={"identifier": ADMIN_MOBILE})
    unknown = client.post("/api/auth/admin/otp/request", json={"identifier": "9999999999"})
    assert known.status_code == unknown.status_code == 200
    assert known.json() == unknown.json()
    assert client.post("/api/auth/admin/otp/verify", json={"identifier": "9999999999", "code": "123456"}).status_code == 401
    assert client.post("/api/auth/admin/otp/request", json={"identifier": ADMIN_MOBILE, "channel": "fax"}).status_code == 422
    assert client.post("/api/auth/nobody/otp/request", json={"identifier": ADMIN_MOBILE}).status_code == 404


def test_otp_resend_cooldown_and_hourly_cap(client, monkeypatch):
    from config.settings import settings

    monkeypatch.setattr(settings, "OTP_RESEND_SECONDS", 60)
    assert client.post("/api/auth/admin/otp/request", json={"identifier": ADMIN_MOBILE}).status_code == 200
    r = client.post("/api/auth/admin/otp/request", json={"identifier": ADMIN_MOBILE})
    assert r.status_code == 429 and "Retry-After" in r.headers
    monkeypatch.setattr(settings, "OTP_RESEND_SECONDS", 0)
    monkeypatch.setattr(settings, "OTP_MAX_SENDS_PER_HOUR", 3)
    for _ in range(2):
        client.post("/api/auth/admin/otp/request", json={"identifier": ADMIN_MOBILE})
    assert client.post("/api/auth/admin/otp/request", json={"identifier": ADMIN_MOBILE}).status_code == 429
    monkeypatch.setattr(settings, "OTP_MAX_REQUESTS_PER_IP_PER_HOUR", 1)
    assert client.post("/api/auth/admin/otp/request", json={"identifier": "9999999999"}).status_code == 429


def test_otp_expired_code_rejected(client, monkeypatch):
    from services import otp_service

    code = request_code(client, ADMIN_MOBILE)
    real_now = otp_service._now()
    monkeypatch.setattr(otp_service, "_now", lambda: real_now + 3600)
    assert client.post("/api/auth/admin/otp/verify", json={"identifier": ADMIN_MOBILE, "code": code}).status_code == 401


def test_otp_email_channel_and_sms_fallback(client, admin, monkeypatch):
    from config.settings import settings
    from services import otp_delivery

    sent = []

    async def fake_sms(key, phone, code):
        sent.append(("sms", phone))
        raise otp_delivery.DeliveryError("blocked")

    async def fake_email(key, address, code):
        sent.append(("email", address))
        otp_delivery.console_outbox[key] = code

    monkeypatch.setattr("services.otp_service.send_sms", fake_sms)
    monkeypatch.setattr("services.otp_service.send_email", fake_email)
    make_member(client, admin)
    sent.clear()
    login(client, "9111111111", "user")
    assert sent == [("sms", "+919111111111"), ("email", "mary@example.com")]
    sent.clear()
    request_code(client, "9111111111", "user", channel="email")
    assert sent == [("email", "mary@example.com")]
    monkeypatch.setattr(settings, "OTP_SMS_ENABLED", False)
    sent.clear()
    request_code(client, ADMIN_MOBILE)
    assert sent == []


def test_unauthenticated_and_bad_ids(client, admin):
    assert client.get("/api/people").status_code == 401
    assert client.get("/api/people/not-a-real-id", headers=admin).status_code == 404
    assert client.get("/api/events/zzz", headers=admin).status_code == 404
    assert client.put("/api/households/zzz", json={"name": "x"}, headers=admin).status_code == 404


def test_person_crud_search_and_duplicates(client, admin):
    r = client.post("/api/people", json=person_payload("John", "Doe", "john@example.com", "9876543210"), headers=admin)
    assert r.status_code == 200
    pid = r.json()["data"]["id"]
    assert "_id" not in r.json()["data"]
    assert client.post("/api/people", json=person_payload("J", "D", "JOHN@example.com"), headers=admin).status_code == 400
    child = client.post("/api/people", json=person_payload("Kid", "Doe", ""), headers=admin)
    assert child.status_code == 200 and child.json()["data"]["email"] is None
    found = client.get("/api/people", params={"search": "john doe"}, headers=admin).json()["data"]
    assert [p["id"] for p in found] == [pid]
    assert client.get("/api/people", params={"search": "43210"}, headers=admin).json()["data"][0]["id"] == pid
    assert client.get("/api/people", params={"search": "(("}, headers=admin).status_code == 200
    r = client.put(f"/api/people/{pid}", json={"maritalStatus": "married", "weddingDate": "2020-02-02"}, headers=admin)
    assert r.json()["data"]["weddingDate"].startswith("2020-02-02")
    r = client.put(f"/api/people/{pid}", json={"maritalStatus": "single"}, headers=admin)
    assert r.json()["data"].get("weddingDate") is None
    assert client.delete(f"/api/people/{pid}", headers=admin).status_code == 200
    assert client.get(f"/api/people/{pid}", headers=admin).status_code == 404


def test_member_access_is_scoped(client, admin):
    mary, mary_auth = make_member(client, admin)
    other = client.post("/api/people", json=person_payload("Other", "Person", "other@example.com"), headers=admin).json()["data"]
    assert client.get(f"/api/people/{mary['id']}", headers=mary_auth).status_code == 200
    assert client.get(f"/api/people/{other['id']}", headers=mary_auth).status_code == 403
    assert client.put(f"/api/people/{other['id']}", json={"firstName": "X"}, headers=mary_auth).status_code == 403
    r = client.put(f"/api/people/{mary['id']}", json={"firstName": "Maria", "role": "head", "isActive": False}, headers=mary_auth)
    assert r.status_code == 200
    assert r.json()["data"]["firstName"] == "Maria" and r.json()["data"]["role"] == "relative" and r.json()["data"]["isActive"] is True
    assert client.get("/api/users", headers=mary_auth).status_code == 403
    assert client.post("/api/people", json=person_payload("A", "B"), headers=mary_auth).status_code == 403
    assert len(client.get("/api/people", headers=mary_auth).json()["data"]) == 1


def test_deactivation_revokes_tokens(client, admin):
    mary, mary_auth = make_member(client, admin)
    users = client.get("/api/users", headers=admin).json()["data"]
    uid = next(u["id"] for u in users if u["personId"] == mary["id"])
    assert client.get("/api/users/me", headers=mary_auth).status_code == 200
    assert client.put(f"/api/users/{uid}", json={"isActive": False}, headers=admin).status_code == 200
    assert client.get("/api/users/me", headers=mary_auth).status_code == 401
    client.put(f"/api/users/{uid}", json={"isActive": True}, headers=admin)
    mary_auth = login(client, "9111111111", "user")
    assert client.get("/api/users/me", headers=mary_auth).status_code == 200
    assert client.post("/api/auth/change-password", json={"currentPassword": "a", "newPassword": "b" * 8}, headers=mary_auth).status_code in (404, 405)


def test_deleting_person_disables_their_login(client, admin):
    mary, _ = make_member(client, admin)
    assert client.delete(f"/api/people/{mary['id']}", headers=admin).status_code == 200
    assert otp_login(client, "9111111111", "user").status_code == 401


def test_admin_safety_rails(client, admin):
    me = client.get("/api/users/me", headers=admin).json()["data"]
    assert client.put(f"/api/users/{me['id']}", json={"isActive": False}, headers=admin).status_code == 400
    assert client.delete(f"/api/users/{me['id']}", headers=admin).status_code == 400
    r = client.post("/api/users", json={"mobile": "92222", "firstName": "A", "lastName": "B"}, headers=admin)
    assert r.status_code == 422
    r = client.post("/api/users", json={"mobile": "9222222222", "admin": True, "firstName": "Second", "lastName": "Admin"}, headers=admin)
    assert r.status_code == 200 and r.json()["data"]["role"] == "admin"
    assert "passwordHash" not in json.dumps(client.get("/api/users", headers=admin).json())


def test_volunteer_permissions(client, admin):
    vol = client.post("/api/people", json=person_payload("Val", "Unteer", "val@example.com", "9333333333"), headers=admin).json()["data"]
    r = client.post("/api/users", json={"mobile": "9333333333", "permissions": ["attendance:read", "attendance:write"], "personId": vol["id"]}, headers=admin)
    assert r.status_code == 200 and r.json()["data"]["role"] == "volunteer"
    assert otp_login(client, "9333333333", "user").status_code == 403
    v = login(client, "9333333333", "volunteer")
    ev = client.post("/api/events", json=event_payload("Service", start=TODAY), headers=admin).json()["data"]
    assert client.get("/api/people", headers=v).status_code == 200
    assert client.post(f"/api/attendance/events/{ev['id']}", json={"eventId": ev["id"], "personIds": [vol["id"]]}, headers=v).status_code == 200
    assert client.post("/api/events", json=event_payload("Nope"), headers=v).status_code == 403
    assert client.post("/api/people", json=person_payload("No", "Way"), headers=v).status_code == 403


def test_households_sync_and_cleanup(client, admin):
    head = client.post("/api/people", json=person_payload("Paul", "Head", "paul@example.com"), headers=admin).json()["data"]
    wife = client.post("/api/people", json=person_payload("Ruth", "Head", "ruth@example.com", gender="female"), headers=admin).json()["data"]
    kid = client.post("/api/people", json=person_payload("Tim", "Head", None), headers=admin).json()["data"]
    body = {"name": "Head Family", "address": head["address"], "phone": "", "email": "", "memberIds": [head["id"], wife["id"], kid["id"]], "headOfHousehold": head["id"], "femaleHeadOfHousehold": wife["id"]}
    r = client.post("/api/households", json=body, headers=admin)
    assert r.status_code == 200, r.text
    hid = r.json()["data"]["id"]
    people = {p["id"]: p for p in client.get("/api/people", params={"householdId": hid}, headers=admin).json()["data"]}
    assert people[head["id"]]["role"] == "head" and people[wife["id"]]["role"] == "spouse" and people[kid["id"]]["role"] == "child"
    assert client.post("/api/households", json={**body, "name": "Dup"}, headers=admin).status_code == 400
    bad = {**body, "headOfHousehold": "someone-else", "memberIds": [kid["id"]]}
    assert client.put(f"/api/households/{hid}", json={"headOfHousehold": "ghost"}, headers=admin).status_code == 400
    assert client.delete(f"/api/people/{head['id']}", headers=admin).status_code == 400
    assert client.delete(f"/api/households/{hid}", headers=admin).status_code == 200
    assert client.get(f"/api/people/{kid['id']}", headers=admin).json()["data"]["householdId"] is None
    assert bad


def test_marriage_creates_household(client, admin):
    groom = client.post("/api/people", json=person_payload("Adam", "One", "adam@example.com", "9444444444"), headers=admin).json()["data"]
    bride = client.post("/api/people", json=person_payload("Eve", "Two", "eve@example.com", gender="female"), headers=admin).json()["data"]
    r = client.post("/api/households/from-marriage", json={"personId": groom["id"], "spousePersonId": bride["id"], "weddingDate": "2025-05-05"}, headers=admin)
    assert r.status_code == 200, r.text
    hh = r.json()["data"]
    assert hh["headOfHousehold"] == groom["id"] and hh["femaleHeadOfHousehold"] == bride["id"]
    assert hh["phone"] == "9444444444" and hh["email"] == "adam@example.com"
    assert client.get(f"/api/people/{bride['id']}", headers=admin).json()["data"]["maritalStatus"] == "married"
    again = client.post("/api/households/from-marriage", json={"personId": groom["id"], "spousePersonId": bride["id"], "weddingDate": "2025-05-05"}, headers=admin)
    assert again.status_code == 400


def test_group_membership_single_source_and_private_events(client, admin):
    mary, mary_auth = make_member(client, admin)
    _, bob_auth = make_member(client, admin, first="Bob", mobile="9555555555")
    g = client.post("/api/groups", json={"name": "Choir", "description": "Sing", "category": "worship"}, headers=admin).json()["data"]
    assert client.post(f"/api/groups/{g['id']}/members/{mary['id']}", headers=admin).json()["data"]["memberCount"] == 1
    assert g["id"] in client.get(f"/api/people/{mary['id']}", headers=admin).json()["data"]["groups"]
    assert client.post(f"/api/groups/{g['id']}/members/ghost", headers=admin).status_code == 400
    ev = client.post("/api/events", json=event_payload("Choir Practice", isPublic=False, groupId=g["id"]), headers=admin).json()["data"]
    assert client.get(f"/api/events/{ev['id']}", headers=mary_auth).status_code == 200
    assert client.get(f"/api/events/{ev['id']}", headers=bob_auth).status_code == 403
    assert ev["id"] in [e["id"] for e in client.get("/api/events", headers=mary_auth).json()["data"]]
    assert ev["id"] not in [e["id"] for e in client.get("/api/events", headers=bob_auth).json()["data"]]
    assert client.post(f"/api/events/{ev['id']}/rsvp", headers=bob_auth).status_code == 403
    client.put(f"/api/people/{mary['id']}", json={"groups": []}, headers=admin)
    assert client.get(f"/api/groups/{g['id']}", headers=admin).json()["data"]["memberIds"] == []
    client.delete(f"/api/groups/{g['id']}", headers=admin)
    assert client.get(f"/api/events/{ev['id']}", headers=admin).json()["data"]["groupId"] is None


def test_rsvp_counts_and_status(client, admin):
    mary, mary_auth = make_member(client, admin)
    ev = client.post("/api/events", json=event_payload("Picnic", capacity=1), headers=admin).json()["data"]
    assert ev["status"] == "upcoming" and ev["createdByName"] == "Office Admin"
    for _ in range(2):
        r = client.post(f"/api/events/{ev['id']}/rsvp", headers=mary_auth)
        assert r.json()["data"]["attendeeCount"] == 1
    _, bob_auth = make_member(client, admin, first="Bob", mobile="9555555555")
    assert client.post(f"/api/events/{ev['id']}/rsvp", headers=bob_auth).status_code == 400
    assert client.delete(f"/api/events/{ev['id']}/rsvp", headers=bob_auth).json()["data"]["attendeeCount"] == 1
    assert client.delete(f"/api/events/{ev['id']}/rsvp", headers=mary_auth).json()["data"]["attendeeCount"] == 0
    assert client.delete(f"/api/events/{ev['id']}/rsvp", headers=mary_auth).json()["data"]["attendeeCount"] == 0
    past = client.post("/api/events", json=event_payload("Old", start=TODAY - timedelta(days=3)), headers=admin).json()["data"]
    assert past["status"] == "completed"
    assert client.post(f"/api/events/{past['id']}/rsvp", headers=mary_auth).status_code == 400
    assert client.post("/api/events", json=event_payload("Bad", start=TODAY, end=TODAY - timedelta(days=1)), headers=admin).status_code == 400
    assert client.get("/api/events", params={"status": "completed"}, headers=admin).json()["pagination"]["total"] == 1


def test_attendance_deduplicates(client, admin):
    p = client.post("/api/people", json=person_payload("Att", "Endee"), headers=admin).json()["data"]
    ev = client.post("/api/events", json=event_payload("Sunday", start=TODAY), headers=admin).json()["data"]
    url = f"/api/attendance/events/{ev['id']}"
    assert len(client.post(url, json={"eventId": ev["id"], "personIds": [p["id"], p["id"]]}, headers=admin).json()["data"]) == 1
    r = client.post(url, json={"eventId": ev["id"], "personIds": [p["id"]]}, headers=admin)
    assert r.json()["data"] == [] and "already" in r.json()["message"]
    assert client.get(url, headers=admin).json()["data"]["totalAttendees"] == 1
    assert client.post("/api/attendance/events/ghost", json={"eventId": "ghost", "personIds": [p["id"]]}, headers=admin).status_code == 404
    assert client.delete(f"{url}/person/{p['id']}", headers=admin).status_code == 200
    assert client.get("/api/dashboard/admin", headers=admin).status_code == 200


def test_tasks_member_can_only_change_status(client, admin):
    mary, mary_auth = make_member(client, admin)
    t = client.post("/api/tasks", json={"title": "Set up chairs", "description": "Hall", "status": "open", "priority": "high", "assignedToId": mary["id"], "assignedToType": "person", "dueDate": TODAY.isoformat()}, headers=admin)
    assert t.status_code == 200, t.text
    tid = t.json()["data"]["id"]
    assert client.put(f"/api/tasks/{tid}", json={"status": "completed"}, headers=mary_auth).json()["data"]["status"] == "completed"
    assert client.put(f"/api/tasks/{tid}", json={"title": "Hacked"}, headers=mary_auth).status_code == 403
    assert client.post("/api/tasks", json={"title": "x", "description": "y", "status": "open", "priority": "low", "assignedToId": "ghost", "assignedToType": "person", "dueDate": TODAY.isoformat()}, headers=admin).status_code == 400
    g = client.post("/api/groups", json={"name": "Ushers", "description": "", "category": "service", "memberIds": [mary["id"]]}, headers=admin).json()["data"]
    client.post("/api/tasks", json={"title": "Group job", "description": "", "status": "open", "priority": "low", "assignedToId": g["id"], "assignedToType": "group", "dueDate": TODAY.isoformat()}, headers=admin)
    assert {t["title"] for t in client.get("/api/tasks", headers=mary_auth).json()["data"]} == {"Set up chairs", "Group job"}


def test_announcements_blessings_and_dashboards(client, admin):
    mary, mary_auth = make_member(client, admin)
    a = client.post("/api/announcements", json={"title": "Welcome", "message": "Hello church", "priority": "normal"}, headers=admin)
    assert a.status_code == 200 and a.json()["data"]["createdByName"] == "Office Admin"
    client.post("/api/announcements", json={"title": "Fire drill", "message": "Now", "priority": "urgent"}, headers=admin)
    titles = [x["title"] for x in client.get("/api/announcements", headers=mary_auth).json()["data"]]
    assert titles[0] == "Fire drill"
    assert client.post("/api/announcements", json={"title": "x", "message": "y", "priority": "normal"}, headers=mary_auth).status_code == 403
    b = client.post("/api/blessings", json={"requestMessage": "Pray for my exam"}, headers=mary_auth).json()["data"]
    r = client.put(f"/api/blessings/{b['id']}/reply", json={"adminReply": "Praying for you"}, headers=admin)
    assert r.json()["data"]["status"] == "replied" and r.json()["data"]["repliedByName"] == "Office Admin"
    assert client.get(f"/api/blessings/{b['id']}", headers=mary_auth).status_code == 200
    dash = client.get("/api/dashboard/user", headers=mary_auth).json()["data"]
    assert dash["myBlessingRequests"] == 0 and len(dash["recentAnnouncements"]) == 2
    stats = client.get("/api/dashboard/admin", headers=admin).json()["data"]
    assert stats["totalMembers"] >= 1 and stats["pendingBlessings"] == 0


def test_settings_and_public_settings(client, admin):
    assert client.get("/api/settings/public").json()["data"]["churchName"] == ""
    r = client.put("/api/settings", json={"churchName": "St. Thomas Church", "contactEmail": ""}, headers=admin)
    assert r.status_code == 200 and r.json()["data"]["churchName"] == "St. Thomas Church"
    public = client.get("/api/settings/public").json()["data"]
    assert public["churchName"] == "St. Thomas Church"
    assert set(public) == {"churchName", "serviceTimes", "contactEmail", "phone", "address"}


def test_private_certificate_upload(client, admin):
    p = client.post("/api/people", json=person_payload("Cert", "Holder"), headers=admin).json()["data"]
    pdf = b"%PDF-1.4 test certificate"
    r = client.post("/api/uploads", data={"purpose": "baptism_certificate"}, files={"file": ("c.pdf", pdf, "application/pdf")}, headers=admin)
    assert r.status_code == 200
    ref = r.json()["data"]["url"]
    assert ref.startswith("private://")
    client.put(f"/api/people/{p['id']}", json={"baptismCertificate": ref}, headers=admin)
    assert client.get(f"/uploads/{ref.split('://')[1]}").status_code == 404
    dl = client.get(f"/api/people/{p['id']}/baptism-certificate", headers=admin)
    assert dl.status_code == 200 and dl.content == pdf
    fake = client.post("/api/uploads", data={"purpose": "person_avatar"}, files={"file": ("a.png", b"not an image", "image/png")}, headers=admin)
    assert fake.status_code == 400


def test_push_notifications_flow(client, admin, monkeypatch):
    from config.settings import settings
    from services import notification_service

    assert client.get("/api/notifications/config").json()["data"]["enabled"] is False
    sub = {"endpoint": "https://push.example.com/abc", "keys": {"p256dh": "B" * 40, "auth": "A" * 16}}
    assert client.post("/api/notifications/subscribe", json=sub, headers=admin).status_code == 503
    monkeypatch.setattr(settings, "VAPID_PUBLIC_KEY", "public-key")
    monkeypatch.setattr(settings, "VAPID_PRIVATE_KEY", "private-key")
    sent = []
    statuses = iter([201, 410])
    monkeypatch.setattr(notification_service, "_send_one", lambda s, payload: sent.append(json.loads(payload)) or next(statuses))
    mary, mary_auth = make_member(client, admin)
    assert client.post("/api/notifications/subscribe", json=sub, headers=mary_auth).status_code == 200
    assert client.post("/api/notifications/subscribe", json=sub, headers=mary_auth).status_code == 200
    assert client.get("/api/notifications/status", headers=mary_auth).json()["data"]["devices"] == 1
    client.post("/api/announcements", json={"title": "Choir", "message": "Practice tonight", "priority": "important"}, headers=admin)
    assert sent[-1] == {"title": "Important: Choir", "body": "Practice tonight", "url": "/user/announcements", "tag": sent[-1]["tag"]}
    client.post("/api/announcements", json={"title": "Second", "message": "x", "priority": "normal"}, headers=admin)
    assert client.get("/api/notifications/status", headers=mary_auth).json()["data"]["devices"] == 0
    assert client.post("/api/notifications/subscribe", json={**sub, "endpoint": "http://insecure"}, headers=mary_auth).status_code == 400


def test_write_permission_implies_read(client, admin):
    vol = client.post("/api/people", json=person_payload("Wri", "Ter", "w@example.com", "9666666666"), headers=admin).json()["data"]
    client.post("/api/users", json={"mobile": "9666666666", "permissions": ["attendance:write", "events:write"], "personId": vol["id"]}, headers=admin)
    v = login(client, "9666666666", "volunteer")
    ev = client.post("/api/events", json=event_payload("Service", start=TODAY), headers=v)
    assert ev.status_code == 200
    assert client.get("/api/events", headers=v).status_code == 200
    assert client.get(f"/api/attendance/events/{ev.json()['data']['id']}", headers=v).status_code == 200
    assert client.post("/api/groups", json={"name": "x", "description": "", "category": "y"}, headers=v).status_code == 403
