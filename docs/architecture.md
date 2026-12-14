# QT ERP Architecture (Sprint 1 Foundation)

## 1. Architectural Principles

- **Strict Client-Server Separation:** The React/Tauri frontend communicates exclusively with the FastAPI backend over HTTP/JSON. The frontend never accesses PostgreSQL directly.
- **Backend-Owned Business Logic & Validation:** All authentication, authorization, validation (Pydantic), and persistence (SQLAlchemy) reside in the Python backend.
- **PostgreSQL as Single Source of Truth:** Production and development persistence use PostgreSQL with Alembic migrations. SQLite is never used as a replacement for PostgreSQL.
- **Server-Ready Deployment:** Configuration is driven by environment variables (`.env`), enabling seamless transition from a single development PC to a dedicated shop server serving 4–10 concurrent users.
- **Security by Default:** Passwords are hashed using Argon2id (`pwdlib`), JWTs are signed using an environment-configured secret, endpoints are protected by role-based dependencies, and authentication/admin events are recorded in an `audit_logs` table.

## 2. System Topology

```text
+-----------------------------------+       HTTP / JSON       +-----------------------------------+
|  Windows Desktop Client (Tauri 2) |  <===================>  |  FastAPI Backend (Python 3.12)    |
|  React + TypeScript + Tailwind    |   Bearer JWT + i18n     |  Pydantic + SQLAlchemy + Alembic  |
+-----------------------------------+                         +-----------------------------------+
                                                                                |
                                                                      psycopg / SQLAlchemy
                                                                                |
                                                                                v
                                                              +-----------------------------------+
                                                              |  PostgreSQL Database              |
                                                              |  users, roles, audit_logs         |
                                                              +-----------------------------------+
```

## 3. Backend Module Layout

- `app/core/config.py`: Pydantic `BaseSettings` loading `.env` from repository root or backend directory.
- `app/core/security.py`: Argon2id password hashing/verification and JWT creation/decoding.
- `app/db/session.py`: SQLAlchemy engine, `SessionLocal`, and `get_db` dependency with explicit PostgreSQL health check (`SELECT 1`).
- `app/models/`: SQLAlchemy 2 declarative models (`Role`, `User`, `AuditLog`).
- `app/schemas/`: Pydantic v2 request/response contracts.
- `app/api/v1/`: Versioned REST endpoints (`/health`, `/auth/login`, `/auth/me`, `/users`).

## 4. Frontend Module Layout

- `src/i18n/`: English (`en`) and Marathi (`mr`) translation dictionaries and `LanguageContext`.
- `src/contexts/AuthContext.tsx`: Token storage, current user session hydration, login/logout actions.
- `src/api/client.ts`: Typed fetch wrapper communicating with FastAPI.
- `src/components/`: Minimalist black/white/grey desktop shell (`Sidebar`, `TopBar`, `Dashboard`, `ModulePlaceholder`).
- `src/pages/LoginPage.tsx`: Authenticated entry point.

## 5. Localization (English & Marathi)

- Language preference is persisted in `localStorage` and switchable from both the Login screen and the Dashboard/TopBar.
- All UI labels in Sprint 1 (navigation, login, system status, user role, language switcher) have complete English and Marathi translations.
