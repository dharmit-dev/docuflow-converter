from pathlib import Path
from typing import List
from fastapi import APIRouter, BackgroundTasks, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse

from app.utils.file_utils import (
    HEAVY_MAX_BYTES,
    LIGHTWEIGHT_MAX_BYTES,
    cleanup_file,
    save_upload_file,
    validate_pdf_page_limit,
)
from app.services.pdf_service import (
    convert_pdf_to_word,
    convert_images_to_pdf,
    extract_text_ocr,
)
from app.services.libre_service import convert_word_to_pdf
from app.services.scan_service import scan_documents_to_pdf

router = APIRouter()


@router.post("/pdf-to-word")
async def pdf_to_word_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    saved_path = await save_upload_file(
        file, allowed_exts={".pdf"}, max_size_bytes=HEAVY_MAX_BYTES
    )
    try:
        validate_pdf_page_limit(saved_path)
        output_path = convert_pdf_to_word(saved_path)
        background_tasks.add_task(cleanup_file, output_path)
        original_stem = Path(file.filename or "document").stem
        return FileResponse(
            path=str(output_path),
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            filename=f"{original_stem}.docx",
        )
    finally:
        if saved_path.exists():
            saved_path.unlink()


@router.post("/word-to-pdf")
async def word_to_pdf_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    saved_path = await save_upload_file(
        file, allowed_exts={".doc", ".docx"}, max_size_bytes=HEAVY_MAX_BYTES
    )
    try:
        output_path = convert_word_to_pdf(saved_path)
        background_tasks.add_task(cleanup_file, output_path)
        original_stem = Path(file.filename or "document").stem
        return FileResponse(
            path=str(output_path),
            media_type="application/pdf",
            filename=f"{original_stem}.pdf",
        )
    finally:
        if saved_path.exists():
            saved_path.unlink()


@router.post("/img-to-pdf")
async def img_to_pdf_endpoint(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
):
    if not files:
        raise HTTPException(status_code=400, detail="Please upload at least one image.")

    saved_paths: list[Path] = []
    try:
        for file in files:
            path = await save_upload_file(
                file,
                allowed_exts={".jpg", ".jpeg", ".png", ".webp"},
                max_size_bytes=LIGHTWEIGHT_MAX_BYTES,
            )
            saved_paths.append(path)

        output_path = convert_images_to_pdf(saved_paths)
        background_tasks.add_task(cleanup_file, output_path)
        return FileResponse(
            path=str(output_path),
            media_type="application/pdf",
            filename="images_combined.pdf",
        )
    finally:
        for p in saved_paths:
            if p.exists():
                p.unlink()


@router.post("/ocr-text")
async def ocr_text_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    saved_path = await save_upload_file(
        file,
        allowed_exts={".pdf", ".jpg", ".jpeg", ".png", ".webp"},
        max_size_bytes=HEAVY_MAX_BYTES,
    )
    try:
        if saved_path.suffix.lower() == ".pdf":
            validate_pdf_page_limit(saved_path)
        output_path = extract_text_ocr(saved_path)
        background_tasks.add_task(cleanup_file, output_path)
        original_stem = Path(file.filename or "document").stem
        return FileResponse(
            path=str(output_path),
            media_type="text/plain",
            filename=f"{original_stem}_ocr.txt",
        )
    finally:
        if saved_path.exists():
            saved_path.unlink()


@router.post("/scan-to-pdf")
async def scan_to_pdf_endpoint(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    mode: str = Form("magic"),
    auto_crop: bool = Form(True),
):
    if not files:
        raise HTTPException(status_code=400, detail="Please upload at least one image.")
    if mode not in {"magic", "bw", "original"}:
        raise HTTPException(
            status_code=400,
            detail="Invalid scan mode. Must be 'magic', 'bw', or 'original'.",
        )

    saved_paths: list[Path] = []
    try:
        for file in files:
            path = await save_upload_file(
                file,
                allowed_exts={".jpg", ".jpeg", ".png", ".webp"},
                max_size_bytes=LIGHTWEIGHT_MAX_BYTES,
            )
            saved_paths.append(path)

        output_path = scan_documents_to_pdf(
            saved_paths, mode=mode, auto_crop=auto_crop
        )
        background_tasks.add_task(cleanup_file, output_path)
        return FileResponse(
            path=str(output_path),
            media_type="application/pdf",
            filename="scanned_document.pdf",
        )
    finally:
        for p in saved_paths:
            if p.exists():
                p.unlink()
