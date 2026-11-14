import os

import fitz
import pytesseract
from PIL import Image


def extract_text_from_image(file_path):
    image = Image.open(file_path)

    text = pytesseract.image_to_string(
        image,
        lang="fas+eng",
    )

    return text.strip()


def extract_text_from_pdf(file_path):
    document = fitz.open(file_path)

    extracted_text = []

    for page in document:
        page_text = page.get_text().strip()

        if page_text:
            extracted_text.append(page_text)

    text = "\n".join(extracted_text)

    if text.strip():
        return text.strip()

    # Scanned PDF: use OCR
    extracted_text = []

    for page in document:
        pix = page.get_pixmap(dpi=200)
        image = Image.frombytes(
            "RGB",
            [pix.width, pix.height],
            pix.samples,
        )

        page_text = pytesseract.image_to_string(
            image,
            lang="fas+eng",
        )

        if page_text.strip():
            extracted_text.append(page_text.strip())

    return "\n".join(extracted_text).strip()


def extract_text(file_path):
    extension = os.path.splitext(file_path)[1].lower()

    if extension == ".pdf":
        return extract_text_from_pdf(file_path)

    if extension in [".jpg", ".jpeg", ".png", ".tif", ".tiff", ".bmp"]:
        return extract_text_from_image(file_path)

    raise ValueError("Unsupported file format.")
