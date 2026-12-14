from pathlib import Path
from typing import List
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse

from app.utils.file_utils import save_upload_file
from app.services.pdf_service import (
    merge_pdfs,
    split_pdf,
    protect_pdf,
    unlock_pdf,
    compress_pdf,
)

router = APIRouter()


@router.post("/merge")
async def merge_pdf_endpoint(files: List[UploadFile] = File(...)):
    if len(files) < 2:
        raise HTTPException(status_code=400, detail="Please upload at least 2 PDF files to merge.")

    saved_paths: list[Path] = []
    try:
        for file in files:
            path = await save_upload_file(file, allowed_exts={".pdf"})
            saved_paths.append(path)

        output_path = merge_pdfs(saved_paths)
        return FileResponse(
            path=str(output_path),
            media_type="application/pdf",
            filename="merged_document.pdf",
        )
    finally:
        for p in saved_paths:
            if p.exists():
                p.unlink()


@router.post("/split")
async def split_pdf_endpoint(
    file: UploadFile = File(...),
    pages: str = Form(..., description="Page range e.g. '1-3, 5'"),
):
    saved_path = await save_upload_file(file, allowed_exts={".pdf"})
    try:
        output_path = split_pdf(saved_path, pages)
        original_stem = Path(file.filename or "document").stem
        return FileResponse(
            path=str(output_path),
            media_type="application/pdf",
            filename=f"{original_stem}_split.pdf",
        )
    finally:
        if saved_path.exists():
            saved_path.unlink()


@router.post("/protect")
async def protect_pdf_endpoint(
    file: UploadFile = File(...),
    password: str = Form(...),
):
    if not password.strip():
        raise HTTPException(status_code=400, detail="Password cannot be empty.")

    saved_path = await save_upload_file(file, allowed_exts={".pdf"})
    try:
        output_path = protect_pdf(saved_path, password)
        original_stem = Path(file.filename or "document").stem
        return FileResponse(
            path=str(output_path),
            media_type="application/pdf",
            filename=f"{original_stem}_protected.pdf",
        )
    finally:
        if saved_path.exists():
            saved_path.unlink()


@router.post("/unlock")
async def unlock_pdf_endpoint(
    file: UploadFile = File(...),
    password: str = Form(...),
):
    if not password:
        raise HTTPException(status_code=400, detail="Password cannot be empty.")

    saved_path = await save_upload_file(file, allowed_exts={".pdf"})
    try:
        output_path = unlock_pdf(saved_path, password)
        original_stem = Path(file.filename or "document").stem
        return FileResponse(
            path=str(output_path),
            media_type="application/pdf",
            filename=f"{original_stem}_unlocked.pdf",
        )
    finally:
        if saved_path.exists():
            saved_path.unlink()


@router.post("/compress")
async def compress_pdf_endpoint(file: UploadFile = File(...)):
    saved_path = await save_upload_file(file, allowed_exts={".pdf"})
    try:
        output_path = compress_pdf(saved_path)
        original_stem = Path(file.filename or "document").stem
        return FileResponse(
            path=str(output_path),
            media_type="application/pdf",
            filename=f"{original_stem}_compressed.pdf",
        )
    finally:
        if saved_path.exists():
            saved_path.unlink()
