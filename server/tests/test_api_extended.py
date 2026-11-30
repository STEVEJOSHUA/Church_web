from datetime import timedelta

import pytest

from test_api import ADMIN_MOBILE, ADMIN_PASSWORD, TODAY, admin, client, event_payload, login, make_member, person_payload

assert client and admin


ADMIN_ONLY_ENDPOINTS = [
    ("get", "/api/users"),
    ("post", "/api/users"),
    ("put", "/api/settings"),
    ("post", "/api/notifications/broadcast"),
    ("get", "/api/dashboard/admin"),
    ("get", "/api/search?q=a"),
    ("post", "/api/areas"),
    ("post", "/api/groups"),
    ("post", "/api/events"),
    ("post", "/api/tasks"),
    ("post", "/api/announcements"),
    ("post", "/api/households"),
    ("post", "/api/households/from-marriage"),
]


def test_member_is_refused_on_every_admin_endpoint(client, admin):
    _, member = make_member(client, admin)
    for method, url in ADMIN_ONLY_ENDPOINTS:
        r = getattr(client, method)(url, headers=member, **({"json": {}} if method != "get" else {}))
        assert r.status_code in (403, 422), f"{method.upper()} {url} returned {r.status_code}"
        if r.status_code == 422:
            r = getattr(client, method)(url, headers=member, json={"title": "x", "message": "y", "priority": "normal", "name": "x", "body": "y"})
            assert r.status_code in (403, 422), f"{method.upper()} {url} returned {r.status_code}"


def test_invalid_and_refresh_tokens(client, admin):
    assert client.get("/api/users/me", headers={"Authorization": "Bearer not-a-token"}).status_code == 401
    r = client.post("/api/auth/admin/login", json={"mobile": ADMIN_MOBILE, "password": ADMIN_PASSWORD}).json()["data"]
    assert client.get("/api/users/me", headers={"Authorization": f"Bearer {r['refresh_token']}"}).status_code == 401
    refreshed = client.post("/api/auth/refresh", json={"refreshToken": r["refresh_token"]})
    assert refreshed.status_code == 200
    assert client.get("/api/users/me", headers={"Authorization": f"Bearer {refreshed.json()['data']['access_token']}"}).status_code == 200
    assert client.post("/api/auth/refresh", json={"refreshToken": r["access_token"]}).status_code == 401
    assert client.post("/api/auth/logout").status_code == 200


def test_refresh_token_revoked_after_password_change(client, admin):
    mary, _ = make_member(client, admin)
    r = client.post("/api/auth/user/login", json={"mobile": "9111111111", "password": "MemberPass@1"}).json()["data"]
    client.put(f"/api/people/{mary['id']}/portal-account", json={"password": "Changed@123"}, headers=admin)
    assert client.post("/api/auth/refresh", json={"refreshToken": r["refresh_token"]}).status_code == 401
    login(client, "9111111111", "Changed@123", "user")


def test_login_by_email_and_wrong_portal_messages(client, admin):
    make_member(client, admin)
    assert client.post("/api/auth/user/login", json={"mobile": "MARY@example.com", "password": "MemberPass@1"}).status_code == 200
    r = client.post("/api/auth/volunteer/login", json={"mobile": "9111111111", "password": "MemberPass@1"})
    assert r.status_code == 403 and "Member sign-in" in r.json()["detail"]


def test_areas_crud_and_guards(client, admin):
    a = client.post("/api/areas", json={"name": "North"}, headers=admin)
    assert a.status_code == 200
    aid = a.json()["data"]["id"]
    assert client.post("/api/areas", json={"name": " north "}, headers=admin).status_code == 400
    assert client.put(f"/api/areas/{aid}", json={"isActive": False}, headers=admin).json()["data"]["isActive"] is False
    p = client.post("/api/people", json=person_payload("Ann", "Area", areaId=aid), headers=admin).json()["data"]
    assert p["areaId"] == aid
    assert client.get("/api/people", params={"areaIds": [aid]}, headers=admin).json()["pagination"]["total"] == 1
    assert client.delete(f"/api/areas/{aid}", headers=admin).status_code == 400
    client.put(f"/api/people/{p['id']}", json={"areaId": None}, headers=admin)
    assert client.delete(f"/api/areas/{aid}", headers=admin).status_code == 200
    _, member = make_member(client, admin)
    assert client.get("/api/areas", headers=member).status_code == 200


def test_people_filters_and_pagination(client, admin):
    for i, g in enumerate(["male", "female", "female"]):
        client.post("/api/people", json=person_payload(f"P{i}", "Filter", gender=g), headers=admin)
    r = client.get("/api/people", params={"genders": ["female"], "limit": 1}, headers=admin).json()
    assert r["pagination"]["total"] == 2 and len(r["data"]) == 1 and r["pagination"]["hasMore"] is True
    assert client.get("/api/people", params={"householdIds": ["__none__"]}, headers=admin).json()["pagination"]["total"] == 3


def test_global_search(client, admin):
    client.post("/api/people", json=person_payload("Zacchaeus", "Tree"), headers=admin)
    client.post("/api/groups", json={"name": "Zion Choir", "description": "", "category": "worship"}, headers=admin)
    data = client.get("/api/search", params={"q": "z"}, headers=admin).json()["data"]
    assert data["people"][0]["title"] == "Zacchaeus Tree" and data["groups"][0]["title"] == "Zion Choir"
    assert client.get("/api/search", params={"q": ""}, headers=admin).json()["data"]["people"] == []


def test_household_update_family_tree_and_member_view(client, admin):
    mary, member = make_member(client, admin, first="Mary")
    kid = client.post("/api/people", json=person_payload("Kid", "Member"), headers=admin).json()["data"]
    other = client.post("/api/people", json=person_payload("Other", "Person"), headers=admin).json()["data"]
    body = {"name": "Member Family", "address": mary["address"], "memberIds": [mary["id"], kid["id"]], "headOfHousehold": mary["id"]}
    hh = client.post("/api/households", json=body, headers=admin).json()["data"]
    tree = client.get(f"/api/households/{hh['id']}/family-tree", headers=member).json()["data"]
    assert {m["id"] for m in tree["members"]} == {mary["id"], kid["id"]}
    own = client.get("/api/households", headers=member).json()["data"]
    assert len(own) == 1 and len(own[0]["members"]) == 2
    other_hh = client.post("/api/households", json={**body, "name": "Other", "memberIds": [other["id"]], "headOfHousehold": other["id"]}, headers=admin).json()["data"]
    assert client.get(f"/api/households/{other_hh['id']}", headers=member).status_code == 403
    r = client.put(f"/api/households/{hh['id']}", json={"memberIds": [mary["id"]]}, headers=admin)
    assert r.status_code == 200
    removed = client.get(f"/api/people/{kid['id']}", headers=admin).json()["data"]
    assert removed["householdId"] is None and removed["originHouseholdId"] == hh["id"]
    assert len(client.get(f"/api/households/{hh['id']}/family-tree", headers=admin).json()["data"]["members"]) == 2


def test_group_update_and_member_visibility(client, admin):
    mary, member = make_member(client, admin)
    g = client.post("/api/groups", json={"name": "Youth", "description": "", "category": "youth", "memberIds": [mary["id"]], "leaderId": mary["id"]}, headers=admin).json()["data"]
    assert [x["id"] for x in client.get("/api/groups", headers=member).json()["data"]] == [g["id"]]
    assert client.get(f"/api/groups/{g['id']}", headers=member).status_code == 200
    upd = client.put(f"/api/groups/{g['id']}", json={"memberIds": [], "leaderId": None}, headers=admin).json()["data"]
    assert upd["memberCount"] == 0 and upd["leaderId"] is None
    assert client.get(f"/api/groups/{g['id']}", headers=member).status_code == 403
    assert client.get("/api/people/" + mary["id"], headers=admin).json()["data"]["groups"] == []


def test_event_update_cancel_and_delete_cascade(client, admin):
    p = client.post("/api/people", json=person_payload("Att", "Endee"), headers=admin).json()["data"]
    ev = client.post("/api/events", json=event_payload("Retreat"), headers=admin).json()["data"]
    client.post(f"/api/attendance/events/{ev['id']}", json={"eventId": ev["id"], "personIds": [p["id"]]}, headers=admin)
    r = client.put(f"/api/events/{ev['id']}", json={"status": "cancelled", "capacity": None}, headers=admin).json()["data"]
    assert r["status"] == "cancelled"
    assert client.put(f"/api/events/{ev['id']}", json={"endDate": (TODAY - timedelta(days=30)).isoformat()}, headers=admin).status_code == 400
    assert client.delete(f"/api/events/{ev['id']}", headers=admin).status_code == 200
    assert client.get(f"/api/attendance/person/{p['id']}", headers=admin).json()["data"] == []


def test_announcement_update_delete_and_expiry(client, admin):
    a = client.post("/api/announcements", json={"title": "Old", "message": "m", "priority": "normal", "expiresAt": "2020-01-01T00:00:00"}, headers=admin).json()["data"]
    assert client.get("/api/announcements", headers=admin).json()["data"] == []
    assert len(client.get("/api/announcements", params={"include_expired": True}, headers=admin).json()["data"]) == 1
    r = client.put(f"/api/announcements/{a['id']}", json={"expiresAt": None, "title": "Renewed"}, headers=admin).json()["data"]
    assert r["title"] == "Renewed" and r.get("expiresAt") is None
    assert [x["title"] for x in client.get("/api/announcements", headers=admin).json()["data"]] == ["Renewed"]
    assert client.delete(f"/api/announcements/{a['id']}", headers=admin).status_code == 200
    assert client.get(f"/api/announcements/{a['id']}", headers=admin).status_code == 404


def test_blessing_status_and_privacy(client, admin):
    _, mary = make_member(client, admin)
    _, bob = make_member(client, admin, first="Bob", mobile="9555555555")
    b = client.post("/api/blessings", json={"requestMessage": "Private prayer"}, headers=mary).json()["data"]
    assert client.get(f"/api/blessings/{b['id']}", headers=bob).status_code == 403
    assert client.get("/api/blessings", headers=bob).json()["data"] == []
    assert client.put(f"/api/blessings/{b['id']}/status", json={"status": "completed"}, headers=admin).json()["data"]["status"] == "completed"
    assert client.put(f"/api/blessings/{b['id']}/status", json={"status": "bogus"}, headers=admin).status_code == 422
    assert client.put(f"/api/blessings/{b['id']}/status", json={"status": "completed"}, headers=mary).status_code == 403


def test_image_upload_and_member_profile_photo(client, admin):
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    r = client.post("/api/uploads", data={"purpose": "person_avatar"}, files={"file": ("a.png", png, "image/png")}, headers=admin)
    assert r.status_code == 200 and r.json()["data"]["url"].endswith(".png")
    name = r.json()["data"]["url"].rsplit("/", 1)[1]
    assert client.get(f"/uploads/{name}").status_code == 200
    _, member = make_member(client, admin)
    assert client.post("/api/uploads", data={"purpose": "baptism_certificate"}, files={"file": ("c.pdf", b"%PDF-1", "application/pdf")}, headers=member).status_code == 403
    assert client.post("/api/uploads", data={"purpose": "blessing_request"}, files={"file": ("a.png", png, "image/png")}, headers=member).status_code == 200
    assert client.post("/api/uploads", data={"purpose": "nope"}, files={"file": ("a.png", png, "image/png")}, headers=admin).status_code == 400
    big = b"\x89PNG\r\n\x1a\n" + b"0" * (6 * 1024 * 1024)
    assert client.post("/api/uploads", data={"purpose": "person_avatar"}, files={"file": ("a.png", big, "image/png")}, headers=admin).status_code == 413


def test_user_management_rules(client, admin):
    p = client.post("/api/people", json=person_payload("Link", "Me", "link@example.com", "9777777777"), headers=admin).json()["data"]
    assert client.post("/api/users", json={"mobile": "9777777777", "password": "Member@123"}, headers=admin).status_code == 400
    u = client.post("/api/users", json={"mobile": "9777777777", "password": "Member@123", "personId": p["id"]}, headers=admin).json()["data"]
    assert u["role"] == "member" and u["firstName"] == "Link"
    assert client.post("/api/users", json={"mobile": "9777777777", "password": "Member@123", "personId": p["id"]}, headers=admin).status_code == 400
    assert client.post("/api/users", json={"mobile": "9888888888", "password": "Member@123", "personId": p["id"]}, headers=admin).status_code == 400
    promoted = client.put(f"/api/users/{u['id']}", json={"permissions": ["tasks:write"]}, headers=admin).json()["data"]
    assert promoted["role"] == "volunteer"
    assert client.delete(f"/api/users/{u['id']}", headers=admin).status_code == 200
    assert client.post("/api/auth/volunteer/login", json={"mobile": "9777777777", "password": "Member@123"}).status_code == 401


def test_last_admin_cannot_be_removed_by_another_admin(client, admin):
    second = client.post("/api/users", json={"mobile": "9222222222", "password": "LongEnough1", "admin": True, "firstName": "Two", "lastName": "Admin"}, headers=admin).json()["data"]
    second_auth = login(client, "9222222222", "LongEnough1")
    me = client.get("/api/users/me", headers=admin).json()["data"]
    assert client.put(f"/api/users/{me['id']}", json={"isActive": False}, headers=second_auth).status_code == 200
    assert client.put(f"/api/users/{second['id']}", json={"admin": False}, headers=second_auth).status_code == 400


def test_notification_endpoints_admin_broadcast(client, admin, monkeypatch):
    from config.settings import settings
    from services import notification_service

    monkeypatch.setattr(settings, "VAPID_PUBLIC_KEY", "pub")
    monkeypatch.setattr(settings, "VAPID_PRIVATE_KEY", "priv")
    monkeypatch.setattr(notification_service, "_send_one", lambda s, p: 201)
    assert client.get("/api/notifications/config").json()["data"] == {"enabled": True, "publicKey": "pub"}
    sub = {"endpoint": "https://push.example.com/a", "keys": {"p256dh": "B" * 40, "auth": "A" * 16}}
    client.post("/api/notifications/subscribe", json=sub, headers=admin)
    r = client.post("/api/notifications/broadcast", json={"title": "Hello", "body": "Church"}, headers=admin)
    assert r.status_code == 200 and r.json()["data"]["sent"] == 1
    assert client.post("/api/notifications/test", headers=admin).json()["data"]["sent"] == 1
    assert client.post("/api/notifications/unsubscribe", json={"endpoint": sub["endpoint"]}, headers=admin).status_code == 200
    assert client.post("/api/notifications/test", headers=admin).status_code == 400


@pytest.mark.parametrize("payload,status", [
    ({"title": "x"}, 422),
    ({**event_payload("x"), "status": "unknown"}, 422),
    ({**event_payload("x"), "groupId": "ghost"}, 400),
])
def test_event_validation(client, admin, payload, status):
    assert client.post("/api/events", json=payload, headers=admin).status_code == status


def test_request_size_limit_and_health(client):
    big = "x" * (13 * 1024 * 1024)
    r = client.post("/api/auth/admin/login", content=big, headers={"Content-Type": "application/json"})
    assert r.status_code == 413
    assert client.get("/api/health").json()["status"] == "healthy"


def test_status_all_means_no_filter(client, admin):
    mary, _ = make_member(client, admin)
    client.post("/api/tasks", json={"title": "T", "description": "", "status": "open", "priority": "low", "assignedToId": mary["id"], "assignedToType": "person", "dueDate": TODAY.isoformat()}, headers=admin)
    client.post("/api/events", json=event_payload("E"), headers=admin)
    assert len(client.get("/api/tasks", params={"status": "all"}, headers=admin).json()["data"]) == 1
    assert client.get("/api/events", params={"status": "all"}, headers=admin).json()["pagination"]["total"] == 1
    assert client.get("/api/tasks", params={"status": "completed"}, headers=admin).json()["data"] == []
