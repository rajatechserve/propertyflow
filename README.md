# PropertyFlow

Property rental management for a single landlord/admin, with a NestJS API, React web administration and a React Native Android client.

**Delivery status:** source implementation is provided, but this environment cannot install dependencies or execute framework builds/tests. Do not treat this delivery as production-certified. See [validation evidence](docs/validation.md) before deployment.

## Packages

| Package | Purpose |
| --- | --- |
| [propertyflow-api](propertyflow-api) | NestJS, Prisma, PostgreSQL, JWT, Swagger, billing, documents and reports |
| [propertyflow-web](propertyflow-web) | React, Vite, Material UI, React Query, Axios, Redux Toolkit |
| [propertyflow-mobile](propertyflow-mobile) | React Native landlord/admin Android client |
| [docker](docker) | Multi-stage API/web images and same-origin nginx reverse proxy |
| [tests](tests) | Real-API and Chromium browser acceptance journeys |

The existing API remains V1-compatible, while the additive `20261224160000_saas_foundation` migration provides the database foundation for organization isolation, configurable subscriptions, payment gateway records, notifications, visitors, maintenance, accounting and security deposits. Organization-scoped API/web modules implemented so far: organization context, subscription plans/usage, visitors (approval, check-in/out) and maintenance (status workflow, expenses posted to accounting). These require the user to belong to an organization (created by `prisma/sql/seed.sql` for the demo admin). Razorpay, WhatsApp/SMS, accounting reports, mobile roles and scoping of the legacy V1 modules are still pending.

## Prerequisites

- Current Node.js **22 LTS**, npm and approved package-registry access.
- PostgreSQL, or Docker Desktop with a working daemon and Docker Compose v2.
- Android native builds additionally require the JDK, Android SDK and platform/build tools documented in the [mobile guide](propertyflow-mobile/README.md).
- Playwright Chromium for browser acceptance tests.

There are no fabricated lockfiles. Once registry access is available, install, review and retain the generated lockfiles. Docker uses `npm ci` when a lockfile exists and falls back to `npm install` for this initial delivery; freeze the dependency graph before production release.

## Install and validate

From this directory:

```powershell
npm install
npm run setup
npm run build
npm test
npm run lint
npm run test:coverage
npm run format:check
```

`npm test` runs the acceptance-harness unit tests followed by backend, web and mobile unit suites. Backend coverage must meet the configured **80% threshold**; no coverage measurement was possible here. `npm run test:harness` requires no third-party dependencies.

Use an approved registry. Do not bypass organizational registry restrictions or disable TLS validation.

## Configuration

Set configuration through your approved secret manager or process environment. Creation of environment-template files was blocked by this organization's content-exclusion policy; none should be assumed available.

| Variable | Consumer | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | API / Prisma | PostgreSQL connection string |
| `JWT_SECRET` | API / Compose | Strong randomly generated signing secret |
| `ADMIN_EMAIL` | Seed / Compose | Initial admin email |
| `ADMIN_PASSWORD` | Seed / Compose | Required unique production bootstrap password |
| `PORT` | API | HTTP listening port |
| `CORS_ORIGIN` | API / Compose | Explicit permitted web origin |
| `UPLOAD_DIR` | API | Writable private document directory |
| `DATABASE_PASSWORD` | Compose | PostgreSQL credential; use URL-safe characters in this Compose connection URL |
| `WEB_PORT` | Compose | Published web port |
| `VITE_API_URL` | Web build | API base URL, including `/api`; use `/api` behind nginx |
| `EXPO_PUBLIC_API_URL` | Mobile build | API base URL reachable from the Android device |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | API | Razorpay orders; without them online payment endpoints return 503 |
| `RAZORPAY_WEBHOOK_SECRET` | API | Verifies `POST /api/gateway/razorpay/webhook` (raw-body HMAC) |
| `WHATSAPP_API_URL`, `WHATSAPP_API_TOKEN` | API | HTTP WhatsApp gateway (`POST {to,message}`, bearer token); unset = log-only outside production |
| `SMS_API_URL`, `SMS_API_KEY` | API | HTTP SMS gateway, same contract |
| `APP_BASE_URL` | API | Web origin used in tenant invitation links |

Existing single-landlord data must be assigned to an organization once, using `prisma/sql/backfill-organization.sql`; rows without an organization are invisible to the API.

Never include JWT secrets, database passwords or bootstrap credentials in source control. Mobile public build variables and Vite variables are not secret storage.

### Local API and web

Configure the API environment, then:

```powershell
Set-Location .\propertyflow-api
npx prisma generate
npx prisma migrate deploy
npm run seed
npm run start:dev
```

In another terminal at the project root, with the web API URL configured:

```powershell
npm --prefix propertyflow-web run dev
```

See each package guide for exact package-local commands. For manual Prisma commands, change directory to the [API package](propertyflow-api) first so Prisma resolves its schema.

Swagger is served at `/api/docs`; health readiness is `/api/health`. The development-only initial account is `admin@propertyflow.com` with the password specified in the requirements. Production seed requires an environment-supplied password and must not use that development password. Seeding should not reset an existing admin's password.

### PostgreSQL database scripts and demo data

The following is for a **new development database**, not a production or existing database. Install the PostgreSQL client and configure `DATABASE_URL` securely using the target host, port, user, URL-encoded password and database `propertyflow` with `?schema=public`. Do not commit credentials. Authenticate `psql` through a secure password mechanism such as a protected password file or its password prompt.

Set the `PGHOST`, `PGPORT` and `PGUSER` environment variables for `psql`. From the repository root, create the database and ensure the schema exists:

```sh
psql -X -v ON_ERROR_STOP=1 -d postgres -f propertyflow-api/prisma/sql/create-database.sql
psql -X -v ON_ERROR_STOP=1 -d propertyflow -f propertyflow-api/prisma/sql/schema.sql
```

The creation script intentionally fails if `propertyflow` already exists. It never drops or replaces a database. Apply table definitions and constraints using Prisma so its migration history is recorded, then create the admin account:

```sh
cd propertyflow-api
npx prisma generate
npx prisma migrate deploy
npm run seed
cd ..
```

The canonical table definitions, enums, indexes and constraints are in [the Prisma migration](propertyflow-api/prisma/migrations/20260101000000_init/migration.sql), and the ORM model is in [schema.prisma](propertyflow-api/prisma/schema.prisma). The separate [admin seed](propertyflow-api/prisma/seed.ts) uses `ADMIN_EMAIL` and `ADMIN_PASSWORD`; set a unique password even for a shared development server. Without `ADMIN_PASSWORD`, a development-only default is used. Change it before exposing the service. In production, the seed requires a unique password.

Optionally populate and verify the demonstration rental ledger:

```sh
psql -X -v ON_ERROR_STOP=1 -d propertyflow -f propertyflow-api/prisma/sql/seed.sql
psql -X -v ON_ERROR_STOP=1 -d propertyflow -f propertyflow-api/prisma/sql/verify.sql
```

The demo seed is transactional and deliberately fails if rerun; it must not be used on live data. It uses anonymized values based on the supplied workbook workflow: room occupancy, advances/security deposits, rent and utility-style charges, maintenance, visitors, accounting and notification templates. The verification script checks the expected demo records and their payment totals immediately after seeding. `Document` is intentionally empty because document records must refer to actual files in `UPLOAD_DIR`; `RevokedToken` is populated by real logout events. The old standalone `init.sql` is no longer used: applying it directly would bypass migration history and omit business constraints.

### Docker deployment

Set `DATABASE_PASSWORD`, `JWT_SECRET`, `ADMIN_PASSWORD` and your permitted origin, then:

```powershell
docker compose config
docker compose up --build -d
docker compose ps
docker compose logs migrate api
```

The default web endpoint is `http://localhost:8080` and Swagger is `http://localhost:8080/api/docs`.

Startup order is PostgreSQL readiness -> migration and admin seed -> healthy API -> web proxy. Database and upload data live in named persistent volumes. PostgreSQL is not exposed on the host. API and web runtime containers are non-root.

Stop containers without deleting persistent data:

```powershell
docker compose down
```

Dockerfiles and Compose configuration have **not** been executed here. Validate them on a machine with Docker before relying on them.

## Business behavior

- Soft deletes and audit metadata apply to domain records.
- One active agreement per unit; end date follows start date and monthly rent is positive.
- An agreement's unit belongs to its property. Active agreements drive unit occupancy.
- Generate one invoice per agreement/month/year, idempotently. The scheduler runs on day 1.
- **Confirmed policy:** full monthly rent for any month overlapping an agreement; no partial-month proration.
- Payments permit partial collection, reject overpayment, and update invoice balance/status transactionally.
- Monthly dashboard and period-filtered reports cover expected, collected and outstanding rent.
- Document upload accepts PDF/PNG/JPEG/JPG, at most 10 MB. Access/download requires authentication; raw upload paths must not be publicly served.
- Reports export actual Excel and PDF documents.
- Logout revokes the server-side session rather than just hiding the client UI.

API JSON success shape is `{ "success": true, "message": "Success", "data": ... }`. Errors use `{ "success": false, "message": "...", "errors": [] }`. Paginated resources return `data.items`, `total`, `page` and `limit`. Monetary response values are decimal strings; clients format them for display and the API owns financial arithmetic.

## Runtime acceptance

Use a **dedicated disposable test database**. These tests create rental ledgers and must never target live landlord data. Ledger fixtures remain auditable; discard the dedicated test database after the run. Ordinary standalone document/tenant/property fixtures are cleaned up when possible.

Set:

- `PROPERTYFLOW_TEST_DISPOSABLE=true`
- `PROPERTYFLOW_TEST_API_URL`: API base URL including `/api`
- `PROPERTYFLOW_TEST_WEB_URL`: running web origin
- `PROPERTYFLOW_TEST_EMAIL`, `PROPERTYFLOW_TEST_PASSWORD`: dedicated seeded test admin

Then run:

```powershell
npm run test:api
npx playwright install chromium
npm run test:e2e
```

[API journeys](tests/api) cover login/revocation, agreement and invoice rules, payment concurrency, persistent balances, authenticated file bytes, spoofed file rejection and real export signatures. [Browser journeys](tests/browser) cover authentication, client routing, search and persistent property/tenant visibility against the real API. Browser fixture creation uses the API; form-specific behavior is additionally covered by package tests and still requires runtime review.

## Before a production release

1. Resolve registry access through your administrator, install dependencies and retain reviewed lockfiles.
2. Run all builds, lints and tests; measure backend coverage rather than assuming 80%.
3. Apply migrations and exercise the API/browser flows against real PostgreSQL.
4. Build/install the Android APK and verify emulator and physical-device flows.
5. Validate Docker readiness, restarts, persisted uploads and database backup/restore.
6. Configure HTTPS, production origins, secrets rotation, operational monitoring, retention and encrypted backups.
7. Protect sensitive Aadhaar/PAN documents: restrict access, protect disks/backups and establish deletion/retention policies.
8. Review authorization, financial integrity, upload handling and dependency advisories before internet exposure.

Future SaaS expansion requires a deliberate tenant-isolation model and migration; the repository/service/storage boundaries do not themselves implement multi-tenancy.
