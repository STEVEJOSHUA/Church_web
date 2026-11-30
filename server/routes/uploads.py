import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from config.settings import settings
from utils.dependencies import current_user_has_permission, get_current_user
from utils.helpers import prepare_response

router = APIRouter()

IMAGE_CT = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}
DOCUMENT_CT = {"application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
MAGIC = {
    ".jpg": [b"\xff\xd8\xff"],
    ".png": [b"\x89PNG\r\n\x1a\n"],
    ".gif": [b"GIF87a", b"GIF89a"],
    ".webp": [b"RIFF"],
    ".pdf": [b"%PDF"],
}
MAX_DOCUMENT_BYTES = 10 * 1024 * 1024
STAFF_PURPOSES = {"announcement", "blessing_reply", "person_avatar", "baptism_certificate", "group_photo"}
MEMBER_PURPOSES = {"blessing_request", "profile_avatar"}


@router.post("", response_model=dict)
async def upload_file(purpose: str = Form(...), file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    if purpose in STAFF_PURPOSES:
        if not current_user.get("admin") and not current_user_has_permission(current_user, "uploads:write"):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission to upload this file")
    elif purpose in MEMBER_PURPOSES:
        if not current_user.get("personId") and not current_user.get("admin"):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Your account is not linked to a member record")
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid upload purpose")

    ct = (file.content_type or "").split(";")[0].strip().lower()
    private = purpose == "baptism_certificate"
    ext = (DOCUMENT_CT if private else IMAGE_CT).get(ct)
    max_bytes = MAX_DOCUMENT_BYTES if private else settings.MAX_UPLOAD_BYTES
    if not ext:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported file type")
    raw = await file.read(max_bytes + 1)
    if len(raw) > max_bytes:
        raise HTTPException(status_code=413, detail=f"File too large (max {max_bytes // (1024 * 1024)} MB)")
    if not raw or not any(raw.startswith(sig) for sig in MAGIC[ext]):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="The file content does not match its type")

    name = f"{uuid.uuid4().hex}{ext}"
    root = Path(settings.PRIVATE_UPLOAD_DIR if private else settings.UPLOAD_DIR)
    root.mkdir(parents=True, exist_ok=True)
    (root / name).write_bytes(raw)
    if private:
        return prepare_response({"url": f"private://{name}", "private": True}, "Uploaded")
    return prepare_response({"url": f"{settings.PUBLIC_BASE_URL.rstrip('/')}/uploads/{name}", "private": False}, "Uploaded")
