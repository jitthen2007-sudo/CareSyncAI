# CareSync — Telemedicine, AI Triage & Emergency Dispatch (India)

Full-stack healthcare and telemedicine platform connecting **Patients**, **Doctors**, and **Ambulance Drivers**, localized for Bengaluru / Karnataka (INR `₹`, `+91` phone numbers, ABHA IDs, Ayushman Bharat PM-JAY, and Karnataka Yashasvini).

## Features
- **Role Login & Clinical Overview Portal:** Unified entry dashboard showing live network availability with role-based sign-in for Patient, Doctor, and Ambulance Driver.
- **Patient Dashboard:** Quick actions, upcoming appointment timeline, interactive medication & diagnostic reminders with SMS previews, and ABDM-linked Digital Health Vault (printable E-Prescriptions & AI-explained lab reports).
- **Doctor Dashboard:** Live availability toggle (`Online` / `In-Consultation` / `Offline`), slot schedule manager, patient queue with AI pre-visit briefs & allergy warnings, simulated teleconsultation room, and E-Prescription Builder.
- **Ambulance Driver Dashboard:** Duty status toggle and live SOS emergency dispatch feed with Bengaluru GPS preview, ETA/distance, Critical Emergency Card, and `Accept & Navigate` → `Mark Arrived` → `Resolve` workflow.
- **Unified Agentic AI Assistant:** Voice-to-text symptom logging (Web Speech API), smart specialist matching with 1-click booking, and lab report biomarker simplifier (text & PDF upload) powered by Gemini API with built-in deterministic fallback.
- **Core Modules:** Doctor Directory & Smart Slot Booking, Online Pharmacy with E-Prescription cart auto-fill, Live Blood Bank & Donation Camps, and Insurance & Govt Schemes Explorer.

## Tech Stack
- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React
- **Backend:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy (SQLite by default, PostgreSQL supported via `DATABASE_URL`)

## Setup & Run Locally

### 1. Backend (FastAPI — Port 8000)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env   # Optional: add GEMINI_API_KEY
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (Next.js — Port 3000)
```powershell
cd frontend
npm install
copy .env.example .env.local
npm run dev
```

Open **http://localhost:3000** in your browser. Interactive API docs are available at **http://127.0.0.1:8000/docs**.

## Running Tests
```powershell
# Backend API tests
$env:PYTHONPATH="backend"
backend\.venv\Scripts\python.exe -m pytest backend\tests\test_api.py -v

# Frontend TypeScript & production build check
cd frontend
npx tsc --noEmit
npm run build
```
