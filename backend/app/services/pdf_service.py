import io
import os
import shutil
from pathlib import Path
from fastapi import HTTPException
from pypdf import PdfReader, PdfWriter
from pdf2docx import Converter
from PIL import Image
import fitz
import img2pdf
import pytesseract
import pypdfium2 as pdfium

from app.utils.file_utils import MAX_PDF_PAGES, generate_unique_path, parse_page_ranges

Image.MAX_IMAGE_PIXELS = 25_000_000


def merge_pdfs(pdf_paths: list[Path]) -> Path:
    writer = PdfWriter()
    try:
        for path in pdf_paths:
            reader = PdfReader(str(path))
            if reader.is_encrypted:
                raise HTTPException(
                    status_code=400,
                    detail="One of the uploaded PDFs is password-protected. Please unlock it first.",
                )
            for page in reader.pages:
                writer.add_page(page)

        output_path = generate_unique_path(".pdf")
        with open(output_path, "wb") as f_out:
            writer.write(f_out)
        return output_path
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error merging PDFs: {exc}")


def split_pdf(pdf_path: Path, page_range: str) -> Path:
    try:
        reader = PdfReader(str(pdf_path))
        if reader.is_encrypted:
            raise HTTPException(
                status_code=400,
                detail="This PDF is password-protected. Please unlock it first.",
            )

        total_pages = len(reader.pages)
        page_indices = parse_page_ranges(page_range, total_pages)

        writer = PdfWriter()
        for idx in page_indices:
            writer.add_page(reader.pages[idx])

        output_path = generate_unique_path(".pdf")
        with open(output_path, "wb") as f_out:
            writer.write(f_out)
        return output_path
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error splitting PDF: {exc}")


def convert_pdf_to_word(pdf_path: Path) -> Path:
    try:
        reader = PdfReader(str(pdf_path))
        if reader.is_encrypted:
            raise HTTPException(
                status_code=400,
                detail="This PDF is password-protected and cannot be converted.",
            )

        output_path = generate_unique_path(".docx")
        cv = Converter(str(pdf_path))
        try:
            cv.convert(str(output_path))
        finally:
            cv.close()

        if not output_path.exists():
            raise HTTPException(status_code=500, detail="PDF to Word conversion failed to produce output.")

        return output_path
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error converting PDF to Word: {exc}")


def convert_images_to_pdf(image_paths: list[Path]) -> Path:
    cleaned_images: list[str] = []
    temp_converted: list[Path] = []
    try:
        for img_path in image_paths:
            with Image.open(img_path) as img:
                # img2pdf fails on alpha channels (RGBA/LA/P); convert those cleanly to RGB JPEG/PNG
                if img.mode in ("RGBA", "LA", "P"):
                    rgb_img = Image.new("RGB", img.size, (255, 255, 255))
                    if img.mode == "P":
                        img = img.convert("RGBA")
                    rgb_img.paste(img, mask=img.split()[-1] if img.mode in ("RGBA", "LA") else None)
                    clean_path = generate_unique_path(".jpg")
                    rgb_img.save(clean_path, format="JPEG", quality=95)
                    cleaned_images.append(str(clean_path))
                    temp_converted.append(clean_path)
                elif img.format == "WEBP":
                    clean_path = generate_unique_path(".jpg")
                    img.convert("RGB").save(clean_path, format="JPEG", quality=95)
                    cleaned_images.append(str(clean_path))
                    temp_converted.append(clean_path)
                else:
                    cleaned_images.append(str(img_path))

        output_path = generate_unique_path(".pdf")
        with open(output_path, "wb") as f_out:
            f_out.write(img2pdf.convert(cleaned_images))

        return output_path
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error converting images to PDF: {exc}")
    finally:
        for tmp in temp_converted:
            if tmp.exists():
                tmp.unlink()


def protect_pdf(pdf_path: Path, password: str) -> Path:
    try:
        reader = PdfReader(str(pdf_path))
        if reader.is_encrypted:
            raise HTTPException(
                status_code=400,
                detail="PDF is already password-protected.",
            )

        writer = PdfWriter()
        for page in reader.pages:
            writer.add_page(page)

        writer.encrypt(
            user_password=password,
            owner_password=password,
            algorithm="AES-256",
        )

        output_path = generate_unique_path(".pdf")
        with open(output_path, "wb") as f_out:
            writer.write(f_out)
        return output_path
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error protecting PDF: {exc}")


def unlock_pdf(pdf_path: Path, password: str) -> Path:
    try:
        reader = PdfReader(str(pdf_path))
        if not reader.is_encrypted:
            raise HTTPException(
                status_code=400,
                detail="This PDF is not password-protected.",
            )

        result = reader.decrypt(password)
        if result == 0:
            raise HTTPException(status_code=400, detail="Incorrect password.")

        if len(reader.pages) > MAX_PDF_PAGES:
            raise HTTPException(
                status_code=400,
                detail=f"PDF has {len(reader.pages)} pages, exceeding the maximum limit of {MAX_PDF_PAGES} pages.",
            )

        writer = PdfWriter()
        for page in reader.pages:
            writer.add_page(page)

        output_path = generate_unique_path(".pdf")
        with open(output_path, "wb") as f_out:
            writer.write(f_out)
        return output_path
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error unlocking PDF: {exc}")


def compress_pdf(pdf_path: Path) -> Path:
    temp_img_paths: list[Path] = []
    doc = None
    try:
        doc = fitz.open(str(pdf_path))
        if doc.is_encrypted:
            raise HTTPException(
                status_code=400,
                detail="This PDF is password-protected.",
            )

        processed_xrefs: set[int] = set()
        for page in doc:
            for img_info in page.get_images(full=True):
                xref = img_info[0]
                smask = img_info[1]
                if xref in processed_xrefs:
                    continue
                processed_xrefs.add(xref)

                if smask > 0:
                    continue

                base_image = doc.extract_image(xref)
                if not base_image or not base_image.get("image"):
                    continue

                with Image.open(io.BytesIO(base_image["image"])) as img:
                    if img.width < 150 or img.height < 150:
                        continue
                    if img.mode in ("RGBA", "LA", "PA") or (
                        img.mode == "P" and "transparency" in img.info
                    ):
                        continue

                    if img.mode != "RGB":
                        img = img.convert("RGB")

                    if img.width > 1200:
                        new_height = max(1, int(img.height * (1200 / img.width)))
                        img = img.resize((1200, new_height), Image.Resampling.LANCZOS)

                    temp_img_path = generate_unique_path(".jpg")
                    temp_img_paths.append(temp_img_path)
                    img.save(temp_img_path, format="JPEG", quality=65, optimize=True)

                page.replace_image(xref, filename=str(temp_img_path))

        output_path = generate_unique_path(".pdf")
        doc.save(str(output_path), garbage=4, deflate=True, clean=True)
        doc.close()
        doc = None

        if output_path.stat().st_size >= pdf_path.stat().st_size:
            shutil.copy2(pdf_path, output_path)

        return output_path
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error compressing PDF: {exc}")
    finally:
        if doc is not None:
            doc.close()
        for tmp in temp_img_paths:
            if tmp.exists():
                tmp.unlink()


def _resolve_tesseract_cmd() -> str | None:
    cmd = shutil.which("tesseract")
    if cmd:
        return cmd

    if os.name == "nt":
        win_path = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")
        if win_path.exists():
            return str(win_path)

    return None


def extract_text_ocr(file_path: Path) -> Path:
    tesseract_cmd = _resolve_tesseract_cmd()
    if not tesseract_cmd:
        raise HTTPException(
            status_code=500,
            detail="Tesseract OCR is not installed on the server.",
        )
    pytesseract.pytesseract.tesseract_cmd = tesseract_cmd

    ext = file_path.suffix.lower()
    try:
        extracted_parts: list[str] = []

        if ext == ".pdf":
            pdf = pdfium.PdfDocument(str(file_path))
            try:
                total_pages = len(pdf)
                for idx, page in enumerate(pdf, start=1):
                    bitmap = page.render(scale=2)
                    pil_image = bitmap.to_pil()
                    text = pytesseract.image_to_string(pil_image).strip()
                    if total_pages > 1:
                        extracted_parts.append(f"--- Page {idx} ---\n{text}")
                    else:
                        extracted_parts.append(text)
            finally:
                pdf.close()
        elif ext in {".jpg", ".jpeg", ".png", ".webp"}:
            with Image.open(file_path) as img:
                extracted_parts.append(pytesseract.image_to_string(img).strip())
        else:
            raise HTTPException(
                status_code=400,
                detail="Unsupported file format for OCR.",
            )

        output_path = generate_unique_path(".txt")
        output_text = "\n\n".join(extracted_parts).strip()
        with open(output_path, "w", encoding="utf-8") as f_out:
            f_out.write(output_text)
        return output_path
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error extracting text with OCR: {exc}")
