"""Reversible encryption for stored passwords, so administrators can look them up.

On AWS the copy is encrypted with a dedicated KMS key (PASSWORD_KMS_KEY_ID), bound to the
user id through the KMS encryption context. Without a key (local development and tests)
a Fernet key derived from JWT_SECRET_KEY is used; production refuses to run that way.
"""

import asyncio
import base64
import hashlib

import boto3
from cryptography.fernet import Fernet

from config.aws import client_kwargs
from config.settings import settings

KMS_PREFIX = "kms:"
LOCAL_PREFIX = "fernet:"


class VaultError(Exception):
    pass


def _local() -> Fernet:
    if settings.ENVIRONMENT == "production":
        raise VaultError("PASSWORD_KMS_KEY_ID must be set in production")
    key = hashlib.sha256(f"password-vault:{settings.JWT_SECRET_KEY}".encode()).digest()
    return Fernet(base64.urlsafe_b64encode(key))


def _kms():
    return boto3.client("kms", **client_kwargs())


def _encrypt_sync(user_id: str, password: str) -> str:
    if settings.PASSWORD_KMS_KEY_ID:
        out = _kms().encrypt(
            KeyId=settings.PASSWORD_KMS_KEY_ID,
            Plaintext=password.encode(),
            EncryptionContext={"userId": user_id},
        )
        return KMS_PREFIX + base64.b64encode(out["CiphertextBlob"]).decode()
    return LOCAL_PREFIX + _local().encrypt(f"{user_id}:{password}".encode()).decode()


def _decrypt_sync(user_id: str, blob: str) -> str:
    if blob.startswith(KMS_PREFIX):
        out = _kms().decrypt(
            CiphertextBlob=base64.b64decode(blob[len(KMS_PREFIX):]),
            EncryptionContext={"userId": user_id},
        )
        return out["Plaintext"].decode()
    if blob.startswith(LOCAL_PREFIX):
        owner, _, password = _local().decrypt(blob[len(LOCAL_PREFIX):].encode()).decode().partition(":")
        if owner != user_id:
            raise VaultError("Stored password does not belong to this user")
        return password
    raise VaultError("Unknown password format")


async def encrypt(user_id: str, password: str) -> str:
    return await asyncio.to_thread(_encrypt_sync, user_id, password)


async def decrypt(user_id: str, blob: str) -> str:
    return await asyncio.to_thread(_decrypt_sync, user_id, blob)
