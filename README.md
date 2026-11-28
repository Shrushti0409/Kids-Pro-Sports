# Kids Pro Sports Academy

A sports academy management app with a React interface served by Laravel, a
Laravel REST API, Sanctum session authentication, and MySQL. The application
includes sports, branches, students, enquiries, courses, batches, fees/payments,
attendance, and administrator accounts.

## Project layout

- `backend/` — the Laravel application, including the React source in
  `backend/resources/js/` and styles in `backend/resources/css/`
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
CSRF protection. The React app and API are served from the same Laravel origin,
so no separate frontend server or CORS origin is needed for local development.

## Install and start

For a new checkout, install Composer dependencies, create `backend/.env` from
`.env.example` only if it does not already exist, generate an application key,
configure the intended database, and run migrations. Never overwrite an
existing `.env`.

Install the JavaScript dependencies once:

```powershell
Set-Location "C:\Users\coose\Desktop\Kids Pro Sports\backend"
$env:Path = "C:\Program Files\nodejs;$env:Path"
npm ci
```

Start Laravel in one PowerShell terminal:

```powershell
Set-Location "C:\Users\coose\Desktop\Kids Pro Sports\backend"
& "C:\xampp\php\php.exe" artisan serve
```

Start the Vite development server in a second terminal:

```powershell
Set-Location "C:\Users\coose\Desktop\Kids Pro Sports\backend"
$env:Path = "C:\Program Files\nodejs;$env:Path"
npm run dev
```

Open `http://localhost:8000`. Vite provides asset hot reload while Laravel
serves the React app and API. The API base defaults to `/api/v1`; set
`VITE_API_BASE_URL` only when intentionally using a different API origin.

## Initial accounts and login

There are no committed default credentials. On a new database, finish backend
configuration and migrations, start both servers, open
`http://localhost:8000/setup`, and enter the first Super Admin details. Optional
Admin / Principal accounts can be added in the same form. Passwords must be at
least 12 characters with uppercase, lowercase, a number, and a symbol. Laravel
hashes the passwords and creates all submitted accounts in one transaction.
After a Super Admin exists, the public setup API is locked and the page routes
to Login.

The current database already contains a Super Admin, so initial setup is
intentionally locked. Do not expect or use a built-in password. Super Admins
can create and manage administrator accounts from **Users**; Admin / Principal
accounts cannot manage Super Admin accounts. Branch-specific user assignments
and Coach/Parent panels are not part of this release.

## Validation commands

Run from `backend/`:

```powershell
$env:Path = "C:\Program Files\nodejs;$env:Path"
npm run lint
npm run build
& "C:\xampp\php\php.exe" artisan test
```

See `docs/` for the implemented API, data model, and verified project status.
