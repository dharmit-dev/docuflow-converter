import asyncio
import os
import secrets
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from slowapi.util import get_remote_address

from app.routers import pdf_tools, convert
from app.utils.file_utils import TEMP_DIR, cleanup_old_files

APP_API_KEY = os.getenv("APP_API_KEY", "df_live_9xK7mP2vQ8nL4wR6zT1cJ5yH3bN8fG0s")

DEFAULT_ORIGINS = [
    "https://docuflow-converter.vercel.app",
    "http://localhost:5173",
    "capacitor://localhost",
    "http://localhost",
]
EXTRA_ORIGINS = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]
ALLOWED_ORIGINS = list(dict.fromkeys(DEFAULT_ORIGINS + EXTRA_ORIGINS))

limiter = Limiter(key_func=get_remote_address, default_limits=["12/minute"])


async def periodic_cleanup():
    while True:
        try:
            cleanup_old_files(max_age_seconds=600)  # 10 minutes
        except Exception as exc:
            print(f"[Cleanup Error] {exc}")
        await asyncio.sleep(300)  # Run every 5 minutes


@asynccontextmanager
async def lifespan(app: FastAPI):
    TEMP_DIR.mkdir(parents=True, exist_ok=True)
    cleanup_old_files(max_age_seconds=600)  # Purge leftover files >10 mins on startup
    cleanup_task = asyncio.create_task(periodic_cleanup())
    yield
    cleanup_task.cancel()


app = FastAPI(
    title="DocuFlow Converter API",
    description="Backend API for PDF & Document Conversion Tools",
    version="1.0.0",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(status_code=500, content={"detail": str(exc)})


@app.middleware("http")
async def api_key_middleware(request: Request, call_next):
    path = request.url.path
    if (
        request.method == "OPTIONS"
        or not path.startswith("/api")
        or path in {"/api/health", "/health", "/docs"}
        or path.startswith("/docs")
    ):
        return await call_next(request)

    provided_key = request.headers.get("X-App-Key")
    if not provided_key or not secrets.compare_digest(provided_key, APP_API_KEY):
        return JSONResponse(
            status_code=401,
            content={"detail": "Unauthorized: invalid or missing API key."},
        )

    return await call_next(request)


app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

app.include_router(pdf_tools.router, prefix="/api/pdf", tags=["PDF Tools"])
app.include_router(convert.router, prefix="/api/convert", tags=["Converters"])


@app.get("/api/health")
@limiter.exempt
async def health_check():
    return {"status": "ok", "message": "DocuFlow backend is running"}
