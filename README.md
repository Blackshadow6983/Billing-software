# QT ERP (Quality Traders ERP)

Professional Windows desktop ERP built for **Quality Traders** (Hardware, Electrical, Plumbing, Irrigation, Motors, Pumps, and Agricultural Supplies).

## Technology Stack

- **Desktop Shell:** Tauri 2 (pending Rust + MSVC C++ Build Tools installation)
- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2, Pydantic v2
- **Database:** PostgreSQL + Alembic migrations
- **Testing:** Pytest (backend), Playwright (frontend E2E)

## Project Structure

```text
QT-ERP/
├── backend/              # FastAPI application, SQLAlchemy models, Alembic, Pytest
├── frontend/             # React + TypeScript + Vite + Tailwind + i18n + Playwright
├── docs/                 # Architecture and technical decisions
├── .env.example          # Environment variable template
├── .gitignore            # Git ignore rules
└── README.md
```

## Prerequisites

- **Installed:** Node.js 24+, npm 12+, Python 3.12+, Git, WebView2 Runtime
- **Required for full desktop & DB runtime:**
  - PostgreSQL 16+ (listening on `localhost:5432` or configured `DATABASE_URL`)
  - Rust (`rustup`, `rustc`, `cargo`) + Visual Studio 2022 C++ Build Tools (for Tauri 2)

## Quick Start (Development)

### 1. Environment Setup

Copy `.env.example` to `.env` and update database credentials and `JWT_SECRET_KEY`:

```powershell
Copy-Item .env.example .env
```

### 2. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Run database migrations (requires PostgreSQL):

```powershell
alembic upgrade head
```

Seed initial roles and admin user (via CLI script):

```powershell
python -m app.db.seed
```

Start FastAPI server:

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Run backend tests:

```powershell
pytest
```

### 3. Frontend Setup

```powershell
cd frontend
npm install
npm run dev
```

Run frontend E2E tests:

```powershell
npx playwright test
```
