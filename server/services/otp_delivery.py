import asyncio
import html as html_lib
import logging
from typing import Dict, Optional

import boto3

from config.aws import client_kwargs
from config.settings import settings

logger = logging.getLogger(__name__)

console_outbox: Dict[str, str] = {}


class DeliveryError(Exception):
    pass


def _client(service: str):
    return boto3.client(service, **client_kwargs())


def to_e164(mobile_digits: str) -> Optional[str]:
    digits = "".join(ch for ch in str(mobile_digits or "") if ch.isdigit())
    if len(digits) == 10:
        return f"+91{digits}"
    if len(digits) == 12 and digits.startswith("91"):
        return f"+{digits}"
    if 11 <= len(digits) <= 15:
        return f"+{digits}"
    return None


def _send_sms_sync(phone: str, text: str) -> None:
    attributes = {"AWS.SNS.SMS.SMSType": {"DataType": "String", "StringValue": "Transactional"}}
    if settings.SMS_SENDER_ID:
        attributes["AWS.SNS.SMS.SenderID"] = {"DataType": "String", "StringValue": settings.SMS_SENDER_ID}
    if settings.SMS_ENTITY_ID:
        attributes["AWS.MM.SMS.EntityId"] = {"DataType": "String", "StringValue": settings.SMS_ENTITY_ID}
    if settings.SMS_TEMPLATE_ID:
        attributes["AWS.MM.SMS.TemplateId"] = {"DataType": "String", "StringValue": settings.SMS_TEMPLATE_ID}
    _client("sns").publish(PhoneNumber=phone, Message=text, MessageAttributes=attributes)


def _send_email_sync(to_address: str, subject: str, text: str, html: str) -> None:
    if not settings.SES_FROM_EMAIL:
        raise DeliveryError("SES_FROM_EMAIL is not configured")
    _client("sesv2").send_email(
        FromEmailAddress=settings.SES_FROM_EMAIL,
        Destination={"ToAddresses": [to_address]},
        Content={
            "Simple": {
                "Subject": {"Data": subject, "Charset": "UTF-8"},
                "Body": {"Text": {"Data": text, "Charset": "UTF-8"}, "Html": {"Data": html, "Charset": "UTF-8"}},
            }
        },
    )


async def send_sms(key: str, phone: str, code: str) -> None:
    text = settings.OTP_SMS_TEMPLATE.format(code=code, church=settings.OTP_CHURCH_NAME)
    if settings.otp_console_mode:
        console_outbox[key] = code
        logger.warning("DEV OTP for %s via SMS: %s", key, code)
        return
    try:
        await asyncio.to_thread(_send_sms_sync, phone, text)
    except Exception as exc:
        logger.error("SMS delivery failed: %s", exc)
        raise DeliveryError("SMS could not be sent") from exc


async def send_email(key: str, address: str, code: str) -> None:
    church = settings.OTP_CHURCH_NAME
    minutes = max(1, settings.OTP_TTL_SECONDS // 60)
    subject = f"{code} is your {church} sign-in code"
    text = f"Your sign-in code for {church} is {code}.\n\nIt expires in {minutes} minutes. Do not share it with anyone.\n\nIf you did not try to sign in, you can ignore this email."
    html = (
        f"<p>Your sign-in code for <strong>{html_lib.escape(church)}</strong> is:</p>"
        f"<p style=\"font-size:28px;letter-spacing:6px;font-weight:bold\">{code}</p>"
        f"<p>It expires in {minutes} minutes. Do not share it with anyone.</p>"
        "<p style=\"color:#666\">If you did not try to sign in, you can ignore this email.</p>"
    )
    if settings.otp_console_mode:
        console_outbox[key] = code
        logger.warning("DEV OTP for %s via email: %s", key, code)
        return
    try:
        await asyncio.to_thread(_send_email_sync, address, subject, text, html)
    except Exception as exc:
        logger.error("Email delivery failed: %s", exc)
        raise DeliveryError("Email could not be sent") from exc
