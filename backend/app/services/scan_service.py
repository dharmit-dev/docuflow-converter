from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageOps
import img2pdf
from fastapi import HTTPException

from app.utils.file_utils import generate_unique_path

Image.MAX_IMAGE_PIXELS = 25_000_000


def _order_points(pts: np.ndarray) -> np.ndarray:
    rect = np.zeros((4, 2), dtype="float32")
    s = pts.sum(axis=1)
    rect[0] = pts[np.argmin(s)]
    rect[2] = pts[np.argmax(s)]

    diff = np.diff(pts, axis=1)
    rect[1] = pts[np.argmin(diff)]
    rect[3] = pts[np.argmax(diff)]
    return rect


def _four_point_transform(image: np.ndarray, pts: np.ndarray) -> np.ndarray:
    rect = _order_points(pts)
    (tl, tr, br, bl) = rect

    width_a = np.hypot(br[0] - bl[0], br[1] - bl[1])
    width_b = np.hypot(tr[0] - tl[0], tr[1] - tl[1])
    max_width = max(int(width_a), int(width_b))

    height_a = np.hypot(tr[0] - br[0], tr[1] - br[1])
    height_b = np.hypot(tl[0] - bl[0], tl[1] - bl[1])
    max_height = max(int(height_a), int(height_b))

    if max_width < 1 or max_height < 1:
        return image

    dst = np.array(
        [
            [0, 0],
            [max_width - 1, 0],
            [max_width - 1, max_height - 1],
            [0, max_height - 1],
        ],
        dtype="float32",
    )

    matrix = cv2.getPerspectiveTransform(rect, dst)
    return cv2.warpPerspective(image, matrix, (max_width, max_height))


def _detect_document_contour(image: np.ndarray) -> np.ndarray:
    orig_h, orig_w = image.shape[:2]
    if orig_h <= 0 or orig_w <= 0:
        return image

    target_height = 500.0
    ratio = orig_h / target_height
    new_width = max(1, int(orig_w / ratio))
    resized = cv2.resize(image, (new_width, int(target_height)))

    gray = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    edged = cv2.Canny(blurred, 75, 200)

    contours, _ = cv2.findContours(edged, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    contours = sorted(contours, key=cv2.contourArea, reverse=True)[:5]

    resized_area = float(resized.shape[0] * resized.shape[1])
    min_area = 0.20 * resized_area

    for contour in contours:
        area = cv2.contourArea(contour)
        if area < min_area:
            continue

        peri = cv2.arcLength(contour, True)
        approx = cv2.approxPolyDP(contour, 0.02 * peri, True)
        if len(approx) == 4:
            scaled_pts = approx.reshape(4, 2).astype("float32") * ratio
            return _four_point_transform(image, scaled_pts)

    return image


def _apply_scan_filter(image: np.ndarray, mode: str) -> np.ndarray:
    if mode == "original":
        return image

    if mode == "bw":
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        bw = cv2.adaptiveThreshold(
            gray,
            255,
            cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
            cv2.THRESH_BINARY,
            21,
            15,
        )
        return cv2.cvtColor(bw, cv2.COLOR_GRAY2BGR)

    # "magic" (Magic Color): normalize uneven lighting & boost crispness
    lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
    l_channel, a_channel, b_channel = cv2.split(lab)

    bg_estimate = cv2.GaussianBlur(l_channel, (55, 55), 0)
    bg_estimate = np.maximum(bg_estimate, 1)
    normalized_l = cv2.divide(l_channel, bg_estimate, scale=255)

    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced_l = clahe.apply(normalized_l)

    merged = cv2.merge((enhanced_l, a_channel, b_channel))
    result = cv2.cvtColor(merged, cv2.COLOR_LAB2BGR)

    # Subtle unsharp mask for crisp text
    gaussian = cv2.GaussianBlur(result, (0, 0), 2.0)
    return cv2.addWeighted(result, 1.25, gaussian, -0.25, 0)


def scan_documents_to_pdf(
    image_paths: list[Path],
    mode: str = "magic",
    auto_crop: bool = True,
) -> Path:
    temp_jpegs: list[Path] = []
    try:
        for img_path in image_paths:
            with Image.open(img_path) as pil_img:
                pil_img = ImageOps.exif_transpose(pil_img).convert("RGB")
                if max(pil_img.size) > 2200:
                    pil_img.thumbnail((2200, 2200), Image.Resampling.LANCZOS)
                img_bgr = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)

            if auto_crop:
                img_bgr = _detect_document_contour(img_bgr)

            img_bgr = _apply_scan_filter(img_bgr, mode)

            rgb_array = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
            cleaned_pil = Image.fromarray(rgb_array)
            temp_jpg = generate_unique_path(".jpg")
            cleaned_pil.save(temp_jpg, format="JPEG", quality=92, optimize=True)
            temp_jpegs.append(temp_jpg)

        output_path = generate_unique_path(".pdf")
        with open(output_path, "wb") as f_out:
            f_out.write(img2pdf.convert([str(p) for p in temp_jpegs]))

        return output_path
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error scanning documents to PDF: {exc}")
    finally:
        for tmp in temp_jpegs:
            if tmp.exists():
                tmp.unlink()
