"""Emergency sign-in: create a one-time code for an account without sending SMS or email.

Run it from a trusted computer with AWS credentials for the church account and the SAME
JWT_SECRET_KEY / DYNAMODB_TABLE_PREFIX as the live API, then type the printed code on the
sign-in screen within the code's lifetime (5 minutes by default).
"""
import argparse
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config.database import get_database  # noqa: E402
from config.settings import settings  # noqa: E402
from services.otp_service import find_user, issue_code_for_user  # noqa: E402


async def run(identifier: str) -> int:
    db = get_database()
    user = await find_user(db, identifier)
    if not user or not user.get("isActive", True):
        print("No active account found for that mobile number or email", file=sys.stderr)
        return 1
    code = await issue_code_for_user(db, user)
    minutes = max(1, settings.OTP_TTL_SECONDS // 60)
    print(f"One-time code for {user.get('displayName') or identifier}: {code} (valid {minutes} minutes)")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("identifier", help="Mobile number or email of the account")
    return asyncio.run(run(parser.parse_args().identifier))


if __name__ == "__main__":
    sys.exit(main())
