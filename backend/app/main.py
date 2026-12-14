import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import pdf_tools, convert
from app.utils.file_utils import TEMP_DIR, cleanup_old_files


async def periodic_cleanup():
    while True:
        try:
            cleanup_old_files(max_age_seconds=900)  # 15 minutes
        except Exception as exc:
            print(f"[Cleanup Error] {exc}")
        await asyncio.sleep(300)  # Run every 5 minutes


@asynccontextmanager
async def lifespan(app: FastAPI):
    TEMP_DIR.mkdir(parents=True, exist_ok=True)
    cleanup_task = asyncio.create_task(periodic_cleanup())
    yield
    cleanup_task.cancel()


app = FastAPI(
    title="DocuFlow Converter API",
    description="Backend API for PDF & Document Conversion Tools",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

app.include_router(pdf_tools.router, prefix="/api/pdf", tags=["PDF Tools"])
app.include_router(convert.router, prefix="/api/convert", tags=["Converters"])


@app.get("/api/health")
async def health_check():
    return {"status": "ok", "message": "DocuFlow backend is running"}
