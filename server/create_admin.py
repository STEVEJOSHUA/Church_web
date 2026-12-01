import argparse
import asyncio
import sys

from config.database import connect_to_database
from config.settings import settings
from services.user_service import create_user, normalize_mobile, update_user


async def bootstrap(mobile: str, first: str, last: str, email: str | None) -> int:
    db = await connect_to_database()
    existing = await db.users.find_one({"mobileNormalized": normalize_mobile(mobile)})
    payload = {"admin": True, "isActive": True, "firstName": first, "lastName": last}
    if email:
        payload["email"] = email
    if existing:
        await update_user(db, existing["_id"], payload)
        print(f"Updated existing account {mobile} as an active administrator")
        return 0
    await create_user(db, {"mobile": mobile, **payload})
    print(f"Created administrator {mobile}. Sign in with a one-time code sent to this number or {email or 'no email'}.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Create or restore the church administrator account (sign-in is by one-time code)")
    parser.add_argument("--mobile", default=settings.BOOTSTRAP_ADMIN_MOBILE)
    parser.add_argument("--first-name", default=settings.BOOTSTRAP_ADMIN_FIRST_NAME)
    parser.add_argument("--last-name", default=settings.BOOTSTRAP_ADMIN_LAST_NAME)
    parser.add_argument("--email", default=settings.BOOTSTRAP_ADMIN_EMAIL)
    args = parser.parse_args()
    mobile = args.mobile or input("Administrator mobile number: ").strip()
    if len(normalize_mobile(mobile)) < 10:
        print("A 10+ digit mobile number is required", file=sys.stderr)
        return 1
    if not args.email:
        print("Warning: no email given. Until SMS is enabled, the administrator can only receive codes by email.", file=sys.stderr)
    try:
        return asyncio.run(bootstrap(mobile, args.first_name, args.last_name, args.email))
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
