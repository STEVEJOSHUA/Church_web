import asyncio

import boto3
import pytest

from test_api import ADMIN_MOBILE, admin, client, login, make_member

assert client and admin


def reveal(client, admin, user_id):
    r = client.post(f"/api/users/{user_id}/password/reveal", headers=admin)
    assert r.status_code == 200, r.text
    return r.json()["data"]


def user_row(client, admin, mobile):
    rows = client.get("/api/users/passwords", headers=admin).json()["data"]
    return next(r for r in rows if r["mobile"] == mobile)


def password_login(client, identifier, password, portal="user"):
    return client.post(f"/api/auth/{portal}/password/login", json={"identifier": identifier, "password": password})


def test_new_accounts_get_a_temporary_password_admins_can_reveal(client, admin):
    make_member(client, admin, "Ruth", "9222222222")
    row = user_row(client, admin, "9222222222")
    assert row["hasPassword"] and row["passwordTemporary"]
    temp = reveal(client, admin, row["id"])
    assert temp["temporary"] is True and len(temp["password"]) == 8

    r = password_login(client, "9222222222", temp["password"])
    assert r.status_code == 200, r.text
    assert r.json()["data"]["password_temporary"] is True
    assert password_login(client, "ruth@example.com", temp["password"]).status_code == 200
    assert password_login(client, "9222222222", temp["password"], portal="admin").status_code == 403


def test_member_changes_password_and_admin_sees_the_new_one(client, admin):
    make_member(client, admin, "Esther", "9333333333")
    row = user_row(client, admin, "9333333333")
    old = reveal(client, admin, row["id"])["password"]
    token = password_login(client, "9333333333", old).json()["data"]["access_token"]
    me = {"Authorization": f"Bearer {token}"}

    assert client.post("/api/auth/password/change", json={"newPassword": "abc"}, headers=me).status_code == 400
    assert client.post("/api/auth/password/change", json={"newPassword": "Psalm23!"}).status_code == 401
    r = client.post("/api/auth/password/change", json={"newPassword": "Psalm23!"}, headers=me)
    assert r.status_code == 200, r.text

    assert password_login(client, "9333333333", old).status_code == 401
    r = password_login(client, "9333333333", "Psalm23!")
    assert r.status_code == 200 and r.json()["data"]["password_temporary"] is False
    shown = reveal(client, admin, row["id"])
    assert shown == {"userId": row["id"], "password": "Psalm23!", "temporary": False}


def test_wrong_passwords_lock_the_account_and_unknown_accounts_look_the_same(client, admin):
    make_member(client, admin, "Lydia", "9444444444")
    row = user_row(client, admin, "9444444444")
    right = reveal(client, admin, row["id"])["password"]

    wrong = password_login(client, "9444444444", "nope-nope")
    unknown = password_login(client, "9999999998", "nope-nope")
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["detail"] == unknown.json()["detail"]

    for _ in range(3):
        assert password_login(client, "9444444444", "nope-nope").status_code == 401
    locked = password_login(client, "9444444444", "nope-nope")
    assert locked.status_code == 429 and "Retry-After" in locked.headers
    assert password_login(client, "9444444444", right).status_code == 429

    # An admin reset clears the lock.
    new = client.post(f"/api/users/{row['id']}/password/reset", headers=admin).json()["data"]["password"]
    assert new != right
    assert password_login(client, "9444444444", right).status_code == 401
    assert password_login(client, "9444444444", new).status_code == 200


def test_only_admins_reach_passwords_and_every_view_is_logged(client, admin):
    _, member = make_member(client, admin, "Hannah", "9555555555")
    row = user_row(client, admin, "9555555555")
    for method, path in [
        ("get", "/api/users/passwords"),
        ("get", "/api/users/passwords/log"),
        ("post", "/api/users/passwords/generate-missing"),
        ("post", f"/api/users/{row['id']}/password/reveal"),
        ("post", f"/api/users/{row['id']}/password/reset"),
    ]:
        assert getattr(client, method)(path, headers=member).status_code == 403
        assert getattr(client, method)(path).status_code == 401

    reveal(client, admin, row["id"])
    client.post(f"/api/users/{row['id']}/password/reset", headers=admin)
    log = client.get("/api/users/passwords/log", headers=admin).json()["data"]
    assert [e["action"] for e in log[:2]] == ["reset", "view"]
    assert all(e["viewerName"] == "Office Admin" and e["targetName"].startswith("Hannah") for e in log[:2])

    listed = client.get("/api/users", headers=admin).text + client.get("/api/users/passwords", headers=admin).text
    assert "passwordHash" not in listed and "passwordEnc" not in listed and "scrypt$" not in listed


def test_generate_missing_backfills_older_accounts(client, admin):
    from config import database

    db = database.get_database()
    asyncio.run(db.users.update_many({}, {"$unset": {"passwordHash": "", "passwordEnc": ""}}))
    r = client.post("/api/users/passwords/generate-missing", headers=admin)
    assert r.status_code == 200 and r.json()["data"]["created"] >= 1
    assert client.post("/api/users/passwords/generate-missing", headers=admin).json()["data"]["created"] == 0
    admin_row = user_row(client, admin, ADMIN_MOBILE)
    pw = reveal(client, admin, admin_row["id"])["password"]
    assert password_login(client, ADMIN_MOBILE, pw, portal="admin").status_code == 200


def test_otp_still_works_alongside_passwords(client, admin):
    make_member(client, admin, "Naomi", "9666666666")
    assert login(client, "9666666666", "user")


def test_vault_binds_ciphertext_to_the_user(aws):
    from services import password_vault

    blob = asyncio.run(password_vault.encrypt("user-a", "secret1"))
    assert blob.startswith("fernet:") and "secret1" not in blob
    assert asyncio.run(password_vault.decrypt("user-a", blob)) == "secret1"
    with pytest.raises(password_vault.VaultError):
        asyncio.run(password_vault.decrypt("user-b", blob))


def test_vault_uses_kms_when_a_key_is_configured(aws, monkeypatch):
    from config.settings import settings
    from services import password_vault

    key_id = boto3.client("kms", region_name="us-east-1").create_key()["KeyMetadata"]["KeyId"]
    monkeypatch.setattr(settings, "PASSWORD_KMS_KEY_ID", key_id)
    blob = asyncio.run(password_vault.encrypt("user-a", "secret2"))
    assert blob.startswith("kms:")
    assert asyncio.run(password_vault.decrypt("user-a", blob)) == "secret2"
    with pytest.raises(Exception):
        asyncio.run(password_vault.decrypt("user-b", blob))


def test_production_refuses_to_store_without_kms(monkeypatch):
    from config.settings import settings
    from services import password_vault

    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "PASSWORD_KMS_KEY_ID", "")
    with pytest.raises(password_vault.VaultError):
        asyncio.run(password_vault.encrypt("user-a", "x"))


def test_wrong_card_names_the_right_card_and_keeps_the_code(client, admin):
    make_member(client, admin, "Naomi", "9444444444")
    temp = reveal(client, admin, user_row(client, admin, "9444444444")["id"])["password"]

    r = password_login(client, "9444444444", temp, portal="admin")
    assert r.status_code == 403
    assert r.json() == {"detail": "This is a Members account. Please sign in on the Members card.", "portal": "user"}
    assert password_login(client, "9444444444", "wrong-password", portal="admin").status_code == 401

    from test_api import request_code
    code = request_code(client, ADMIN_MOBILE, "user")
    r = client.post("/api/auth/user/otp/verify", json={"identifier": ADMIN_MOBILE, "code": code})
    assert r.status_code == 403
    assert r.json()["portal"] == "admin" and "Church Office" in r.json()["detail"]
    r = client.post("/api/auth/admin/otp/verify", json={"identifier": ADMIN_MOBILE, "code": code})
    assert r.status_code == 200, "the same code still works on the right card"
