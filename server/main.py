import hmac
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from config.database import close_database_connection, connect_to_database
from config.settings import settings
from services import storage
from routes import (
    announcements,
    areas,
    attendance,
    auth,
    blessings,
    dashboard,
    events,
    groups,
    households,
    notifications,
    people,
    search,
    settings as settings_route,
    tasks,
    uploads,
    users,
)

logging.basicConfig(level=logging.INFO if settings.DEBUG else logging.WARNING, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

if settings.STORAGE_BACKEND != "s3":
    Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
    Path(settings.PRIVATE_UPLOAD_DIR).mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_to_database()
    logger.info("Application started")
    yield
    await close_database_connection()
    logger.info("Application shutdown")


app = FastAPI(title=settings.APP_NAME, version=settings.APP_VERSION, lifespan=lifespan, docs_url="/docs" if settings.DEBUG else None, redoc_url=None)


@app.middleware("http")
async def request_size_limit_middleware(request: Request, call_next):
    if settings.ORIGIN_VERIFY_SECRET and not hmac.compare_digest(request.headers.get("x-origin-verify", ""), settings.ORIGIN_VERIFY_SECRET):
        return JSONResponse(status_code=403, content={"detail": "Forbidden"})
    if request.method in ("POST", "PUT", "PATCH"):
        content_length = request.headers.get("content-length")
        if content_length and content_length.isdigit() and int(content_length) > settings.MAX_REQUEST_SIZE:
            return JSONResponse(status_code=413, content={"detail": "Request body too large"})
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response


app.add_middleware(GZipMiddleware, minimum_size=1024)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _friendly_validation_message(errors: list) -> str:
    parts = []
    for err in errors:
        loc = [str(x) for x in err.get("loc", []) if x not in ("body", "query", "path")]
        msg = str(err.get("msg", "Invalid value")).replace("Value error, ", "")
        parts.append(f"{'.'.join(loc)}: {msg}" if loc else msg)
    return "; ".join(parts) or "Validation error"


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = jsonable_encoder(exc.errors(), custom_encoder={Exception: str})
    return JSONResponse(status_code=422, content={"detail": _friendly_validation_message(errors), "errors": errors})


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail}, headers=getattr(exc, "headers", None))


@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    logger.error("Unhandled exception on %s %s", request.method, request.url.path, exc_info=True)
    return JSONResponse(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, content={"detail": str(exc) if settings.DEBUG else "Something went wrong. Please try again."})


for module, prefix, tag in (
    (auth, "/api/auth", "Authentication"),
    (people, "/api/people", "People"),
    (areas, "/api/areas", "Areas"),
    (households, "/api/households", "Households"),
    (groups, "/api/groups", "Groups"),
    (events, "/api/events", "Events"),
    (attendance, "/api/attendance", "Attendance"),
    (tasks, "/api/tasks", "Tasks"),
    (announcements, "/api/announcements", "Announcements"),
    (blessings, "/api/blessings", "Blessings"),
    (dashboard, "/api/dashboard", "Dashboard"),
    (settings_route, "/api/settings", "Settings"),
    (users, "/api/users", "Users"),
    (uploads, "/api/uploads", "Uploads"),
    (search, "/api/search", "Search"),
    (notifications, "/api/notifications", "Notifications"),
):
    app.include_router(module.router, prefix=prefix, tags=[tag])

UPLOAD_TYPES = {".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif"}


async def public_upload(name: str):
    suffix = Path(name).suffix.lower()
    data = await storage.read(f"/uploads/{name}") if suffix in UPLOAD_TYPES else None
    if data is None:
        return JSONResponse(status_code=404, content={"detail": "Not found"})
    return Response(content=data, media_type=UPLOAD_TYPES[suffix], headers={"Cache-Control": "public, max-age=31536000, immutable"})


if settings.STORAGE_BACKEND != "s3":
    app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")
else:
    app.add_api_route("/uploads/{name}", public_upload, methods=["GET"], include_in_schema=False)


@app.get("/")
async def root():
    return {"message": settings.APP_NAME, "version": settings.APP_VERSION}


@app.get("/health")
async def health():
    return {"status": "healthy"}


@app.get("/api/health")
async def api_health():
    return {"status": "healthy", "version": settings.APP_VERSION}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host=settings.HOST, port=settings.PORT, reload=False)
