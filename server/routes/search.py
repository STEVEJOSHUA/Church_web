from fastapi import APIRouter, Depends, Query

from services.search_service import global_search
from utils.dependencies import get_db, require_admin_or_permissions
from utils.helpers import prepare_response

router = APIRouter()


@router.get("", response_model=dict)
async def search_all(
    q: str = Query("", alias="q"),
    limit: int = Query(8, ge=1, le=50),
    db=Depends(get_db),
    _: dict = Depends(require_admin_or_permissions("search:read")),
):
    result = await global_search(db, q, limit_per=limit)
    return prepare_response(result, "Search completed")
