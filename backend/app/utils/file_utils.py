import os
import time
import uuid
import shutil
from pathlib import Path
from fastapi import UploadFile, HTTPException

TEMP_DIR = Path(__file__).resolve().parent.parent.parent / "temp_files"
TEMP_DIR.mkdir(parents=True, exist_ok=True)

MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024  # 50 MB per file


def generate_unique_path(extension: str) -> Path:
    ext = extension if extension.startswith(".") else f".{extension}"
    return TEMP_DIR / f"{uuid.uuid4().hex}{ext.lower()}"


async def save_upload_file(upload_file: UploadFile, allowed_exts: set[str]) -> Path:
    if not upload_file.filename:
        raise HTTPException(status_code=400, detail="Uploaded file has no filename.")

    ext = Path(upload_file.filename).suffix.lower()
    if ext not in allowed_exts:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(allowed_exts))}",
        )

    dest_path = generate_unique_path(ext)
    size = 0
    try:
        with open(dest_path, "wb") as buffer:
            while chunk := await upload_file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_FILE_SIZE_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail=f"File '{upload_file.filename}' exceeds the 50 MB size limit.",
                    )
                buffer.write(chunk)
    except HTTPException:
        if dest_path.exists():
            dest_path.unlink()
        raise
    except Exception as exc:
        if dest_path.exists():
            dest_path.unlink()
        raise HTTPException(status_code=500, detail=f"Failed to save uploaded file: {exc}")

    return dest_path


def cleanup_old_files(max_age_seconds: int = 900) -> None:
    if not TEMP_DIR.exists():
        return
    now = time.time()
    for item in TEMP_DIR.iterdir():
        try:
            if now - item.stat().st_mtime > max_age_seconds:
                if item.is_file():
                    item.unlink()
                elif item.is_dir():
                    shutil.rmtree(item)
        except Exception:
            pass


def parse_page_ranges(range_str: str, total_pages: int) -> list[int]:
    """
    Parses a 1-indexed page range string like '1-3, 5, 7-8'
    into a sorted, deduplicated list of 0-indexed page numbers.
    """
    if not range_str or not range_str.strip():
        raise HTTPException(status_code=400, detail="Page range cannot be empty.")

    selected_pages: set[int] = set()
    parts = [p.strip() for p in range_str.split(",") if p.strip()]

    for part in parts:
        if "-" in part:
            bounds = part.split("-")
            if len(bounds) != 2 or not bounds[0].strip().isdigit() or not bounds[1].strip().isdigit():
                raise HTTPException(status_code=400, detail=f"Invalid range format: '{part}'")
            start = int(bounds[0].strip())
            end = int(bounds[1].strip())
            if start < 1 or end > total_pages or start > end:
                raise HTTPException(
                    status_code=400,
                    detail=f"Page range '{part}' is out of bounds (PDF has {total_pages} pages).",
                )
            for p in range(start - 1, end):
                selected_pages.add(p)
        else:
            if not part.isdigit():
                raise HTTPException(status_code=400, detail=f"Invalid page number: '{part}'")
            page_num = int(part)
            if page_num < 1 or page_num > total_pages:
                raise HTTPException(
                    status_code=400,
                    detail=f"Page {page_num} is out of bounds (PDF has {total_pages} pages).",
                )
            selected_pages.add(page_num - 1)

    if not selected_pages:
        raise HTTPException(status_code=400, detail="No valid pages selected.")

    return sorted(selected_pages)
