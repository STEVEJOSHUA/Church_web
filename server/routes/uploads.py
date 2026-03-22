import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from config.settings import settings
from utils.dependencies import get_current_user
from utils.helpers import prepare_response

router = APIRouter()

ALLOWED_CT = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}


@router.post("", response_model=dict)
async def upload_file(
    purpose: str = Form(...),
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    if purpose == "announcement" or purpose == "blessing_reply":
        if not current_user.get("admin"):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")
    elif purpose == "blessing_request":
        if current_user.get("admin"):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid purpose")

    ct = (file.content_type or "").split(";")[0].strip().lower()
    ext = ALLOWED_CT.get(ct)
    if not ext:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported file type")

    raw = await file.read()
    if len(raw) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="File too large")

    upload_root = Path(settings.UPLOAD_DIR)
    upload_root.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}{ext}"
    dest = upload_root / name
    dest.write_bytes(raw)

    base = settings.PUBLIC_BASE_URL.rstrip("/")
    url = f"{base}/uploads/{name}"
    return prepare_response({"url": url}, "Uploaded")
