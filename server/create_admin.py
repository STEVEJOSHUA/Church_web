import argparse
import asyncio
import getpass
import sys

from config.database import connect_to_database
from config.settings import settings
from services.user_service import create_user, normalize_mobile, update_user


async def bootstrap(mobile: str, password: str, first: str, last: str, email: str | None) -> int:
    db = await connect_to_database()
    existing = await db.users.find_one({"mobileNormalized": normalize_mobile(mobile)})
    if existing:
        await update_user(db, existing["_id"], {"password": password, "admin": True, "isActive": True, "firstName": first, "lastName": last})
        print(f"Updated existing account {mobile} as an active administrator")
        return 0
    await create_user(db, {"mobile": mobile, "password": password, "admin": True, "firstName": first, "lastName": last, "email": email, "isActive": True})
    print(f"Created administrator {mobile}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Create or reset the church administrator account")
    parser.add_argument("--mobile", default=settings.BOOTSTRAP_ADMIN_MOBILE)
    parser.add_argument("--first-name", default=settings.BOOTSTRAP_ADMIN_FIRST_NAME)
    parser.add_argument("--last-name", default=settings.BOOTSTRAP_ADMIN_LAST_NAME)
    parser.add_argument("--email", default=settings.BOOTSTRAP_ADMIN_EMAIL)
    args = parser.parse_args()
    mobile = args.mobile or input("Administrator mobile number: ").strip()
    password = settings.BOOTSTRAP_ADMIN_PASSWORD or getpass.getpass("Administrator password (8+ characters): ")
    if len(normalize_mobile(mobile)) < 10 or len(password or "") < 8:
        print("A 10+ digit mobile number and an 8+ character password are required", file=sys.stderr)
        return 1
    try:
        return asyncio.run(bootstrap(mobile, password, args.first_name, args.last_name, args.email))
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
