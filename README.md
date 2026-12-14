# DocuFlow — All-in-One Document & PDF Converter

A full-stack document and PDF conversion web application built with **React (Vite + Tailwind CSS)** and **Python (FastAPI)**.

## Features Included (MVP)
1. **Merge PDF** — Combine multiple PDF files into a single document with drag/button reordering.
2. **Split PDF** — Extract specific page ranges (e.g., `1-3, 5`) into a new PDF.
3. **PDF to Word** — Convert `.pdf` documents into editable `.docx` files using `pdf2docx`.
4. **Word to PDF** — Convert `.doc` / `.docx` files into `.pdf` with full formatting using LibreOffice Headless.
5. **Image to PDF** — Combine multiple JPG, PNG, or WEBP images into one PDF.
6. **Auto-Cleanup** — Temporary uploaded and converted files are automatically deleted every 15 minutes.

---

## Prerequisites
1. **Python 3.10+** installed
2. **Node.js 18+** & **npm** installed
3. **LibreOffice** (Required *only* for **Word to PDF** conversion):
   - **Windows:** Download & install LibreOffice from [libreoffice.org](https://www.libreoffice.org/). The backend automatically checks `C:\Program Files\LibreOffice\program\soffice.exe` as well as system `PATH`.
   - **macOS:** `brew install --cask libreoffice`
   - **Linux (Ubuntu/Debian):** `sudo apt install libreoffice`

---

## Step 1: Run the Backend (FastAPI)

Open a terminal in the `backend` folder:

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate

# Install Python dependencies
pip install -r requirements.txt

# Start the FastAPI server
uvicorn app.main:app --reload --port 8000
```

Backend will be live at `http://localhost:8000` (API Docs at `http://localhost:8000/docs`).

---

## Step 2: Run the Frontend (React + Vite)

Open a **second terminal** in the `frontend` folder:

```bash
cd frontend

# Install Node dependencies
npm install

# Start the development server
npm run dev
```

Frontend will open at `http://localhost:5173`.
