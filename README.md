# Kids Pro Sports Academy

A responsive academy administration website: React/Vite frontend, Laravel REST
API, Sanctum session authentication, and MySQL. The application includes the
dashboard and academy record management for sports, branches, students,
enquiries, courses, batches, fees/payments, attendance, and administrator
accounts.

## Project layout

- `frontend/` — React, Vite, Tailwind CSS, React Router, Axios, Recharts
- `backend/` — Laravel, Sanctum, Eloquent, migrations, API controllers
- `docs/PROJECT_STATUS.md` — implementation status and verification
- `docs/API_DOCUMENTATION.md` — API routes and business rules
- `docs/DATABASE_DESIGN.md` — tables, relationships, and constraints

## Local environment and credentials

The existing machine has XAMPP PHP at `C:\xampp\php\php.exe`, Node.js/npm at
`C:\Program Files\nodejs`, and MySQL Server 8 configured for the academy
database on port `3307`. XAMPP MariaDB is a separate server on port `3306`.
Use the already configured, ignored `backend/.env` for database credentials.
Do not copy database credentials, application keys, or passwords into source
control, documentation, or chat.

Laravel's Sanctum SPA authentication uses same-origin session cookies and
CSRF protection; it does not store bearer tokens. Keep the frontend origin,
`FRONTEND_URL`, CORS allowed origin, and `SANCTUM_STATEFUL_DOMAINS` aligned.

## Start the backend

Open a PowerShell terminal:

```powershell
Set-Location "C:\Users\coose\Desktop\Kids Pro Sports\backend"
& "C:\xampp\php\php.exe" artisan serve
```

Laravel serves at `http://localhost:8000`. For a new checkout only, install
Composer dependencies, copy `.env.example` to `.env` if no `.env` exists, set a
new application key, configure and verify the intended MySQL endpoint, and
then run `php artisan migrate`. Never overwrite an existing `.env`. The current
workspace has its database configured and all migrations applied.

## Start the frontend

Open a second PowerShell terminal:

```powershell
Set-Location "C:\Users\coose\Desktop\Kids Pro Sports\frontend"
$env:Path = "C:\Program Files\nodejs;$env:Path"
npm run dev
```

Vite serves at `http://localhost:5173`. If dependencies are absent, run
`npm ci` in `frontend/`. The frontend API base URL can be set in
`frontend/.env` using `VITE_API_BASE_URL`; the default is
`http://localhost:8000/api/v1`.

## Initial accounts and login

There are no committed default credentials. On a new database, finish backend
configuration and migrations, start both servers, open
`http://localhost:5173/setup`, and enter the first Super Admin details. Optional
Admin / Principal accounts can be added in the same form. Passwords must be at
least 12 characters with uppercase, lowercase, a number, and a symbol. Laravel
hashes the passwords and creates all submitted accounts in one transaction.
After a Super Admin exists, the public setup API is locked and the page routes
to Login. Sign in at `http://localhost:5173/login`.

The current database already contains a Super Admin, so initial setup is
intentionally locked. Do not expect or use a built-in password. Super Admins
can create and manage administrator accounts from **Users**; Admin / Principal
accounts cannot manage Super Admin accounts. Branch-specific user assignments
and Coach/Parent panels are not part of this release.

## Validation commands

Frontend, from `frontend/`:

```powershell
$env:Path = "C:\Program Files\nodejs;$env:Path"
npm run lint
npm run build
```

Backend, from `backend/`:

```powershell
& "C:\xampp\php\php.exe" artisan test
& "C:\xampp\php\php.exe" artisan migrate:status
```

See the documentation in `docs/` for the implemented API, data model, and
verified project status.
