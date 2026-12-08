# EVENTFLOW

EVENTFLOW is a React application for creating, managing, discovering, and understanding events. Phase D completes organizer exports, paid-event configuration without payment collection, historical analytics, persistent calendar data, attendee workflows, activity, and settings on the secure Express/Prisma SQLite backend.

## Stack

- React 19 + TypeScript (strict mode)
- Vite 8
- React Router
- Tailwind CSS 4 via `@tailwindcss/vite`
- Lucide React
- Local shadcn-style primitives in `src/components/ui`
- Node 24 + Express 5 + Prisma 6 + SQLite API foundation
- Argon2id password hashing, opaque HttpOnly sessions, and double-submit CSRF protection

## Run locally

```bash
npm install
npm run dev
```

Run the backend in a second terminal:

```bash
npm run db:generate
npm run db:migrate
npm run dev:server
```

The Vite development server keeps its existing port (`5173`) and proxies `/api` to the API at `http://localhost:3001`. `npm run dev:client` is an explicit alias for the existing frontend command. Copy `.env.example` to `.env` (or `.env.local` for browser-only values) and adjust `DATABASE_URL` or `PORT` when needed.

Useful checks:

```bash
npm run typecheck
npm run build
```

## Local backend setup

Copy `.env.example` to `.env` and adjust the local backend values if needed. Keep `.env` out of source control. The browser only uses the optional same-origin `VITE_API_BASE_URL`; it never receives database credentials or session secrets.

Initialize Prisma and SQLite:

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

Start the API and frontend in separate terminals:

```bash
npm run dev:server
npm run dev
```

The Express API listens on `http://localhost:3001`; Vite listens on `http://localhost:5173` and proxies `/api` to Express. The persistent development database is `prisma/dev.db` and is ignored by Git. The default `DATABASE_URL=file:./dev.db` is relative to `prisma/schema.prisma`.

## Backend boundaries

The backend exposes health, CSRF issuance, authentication/session lifecycle, profile/preferences, event lifecycle, public discovery, registrations, attendance, organizer CSV exports, historical analytics, and activity records. State-changing authenticated requests require the `eventflow_csrf` cookie and matching `x-csrf-token` header. Session tokens and password hashes are never stored in plaintext. `npm run db:seed` is intentionally a no-op and does not create a known-password account or fake event data.

The Prisma schema includes event, registration, attendance, and activity-log tables. Public responses only expose published, public events; organizer operations derive identity from the authenticated session. State-changing requests require the `eventflow_csrf` cookie and matching `x-csrf-token` header.

The versioned SQLite migrations are:

- `prisma/migrations/20261011231417_phase_b_foundation/migration.sql`
- `prisma/migrations/20261012000200_integrity_guards/migration.sql`
- `prisma/migrations/20261012000300_datetime_trigger_compatibility/migration.sql`

The latter two add SQLite-level identity, JSON, fee, eligibility, capacity, and
duplicate-registration protections. Prisma 6 stores SQLite `DateTime` values as
Unix-millisecond integers, so the compatibility migration keeps trigger time
comparisons correct.

## Phase D frontend boundaries

Authentication, profiles, preferences, events, registrations, attendance, activity, analytics, and calendar records use the local Express/SQLite backend. Authorized organizers can download registration, attendance, and event-report CSV files; exports are ownership-scoped and formula-safe. Cover images can use validated HTTP URLs or uploaded JPEG, PNG, and WebP files up to 5 MB. Uploads are stored in `UPLOAD_DIR` (default `uploads/`); deployments must point it at persistent storage. Paid events store integer minor units (`registration_fee_minor`) and display prices, but checkout is not available and no payment is collected or marked as paid.

The theme toggle works locally and can be persisted through `user_preferences` from Settings. Public and organizer routes are defined in `src/routes/AppRoutes.tsx`; dashboard routes are protected by `src/routes/RequireAuth.tsx`.

## Checks

```bash
npm run typecheck
npm run build
npm run typecheck:server
npm run test:backend
```

The backend test command creates and removes isolated SQLite databases under `tests/backend/.tmp`, `tests/backend/.tmp-phase-c`, `tests/backend/.tmp-phase-d`, and `tests/backend/.tmp-phase-e`. It exercises cookie sessions, CSRF, validation, profile/preferences authorization, password-change revocation, logout, event lifecycle and ownership, public discovery, registrations, capacity races, fee validation, formula-safe CSV exports, export authorization, organizer cancellation, historical analytics, attendance calculations, dashboard metrics, activity logging, production configuration, rate limiting, malformed JSON, session expiry, restart persistence, and cross-organizer isolation. Analytics uses UTC calendar ranges and returns null rates or comparisons when a denominator is unavailable. Notification preferences are persisted, but no email delivery service is configured.

## Controlled deployment notes

Production requires an explicit `DATABASE_URL` and an HTTPS `APP_ORIGIN`; the
server rejects production startup with a missing database URL or HTTP origin.
SQLite deployment requires persistent writable storage and backups before any
upgrade. Follow `docs/sqlite-backup-restore.md` for the safe
stop/checkpoint/backup/restore procedure. The default sensitive-route rate
limiter is process-local, so a multi-instance deployment needs a shared
rate-limit store or a single-process deployment guarantee. The latest
`npm audit` still reports high-severity advisories for `deepmerge-ts` and
`effect` through Prisma CLI dependencies. The automatic fix requires a
breaking Prisma upgrade; see `docs/phase-e-audit.md`.

## Phase G deployment

The release-readiness runbook and safe single-instance Render reference are in
[`docs/phase-g-deployment.md`](docs/phase-g-deployment.md) and
[`render.yaml`](render.yaml). In production, the Express service exposes `/api`
and serves the built Vite `dist/` directory with SPA fallback, so the frontend
and API can use one HTTPS origin.

Production-shaped commands are:

```bash
npm ci --include=dev
npm run db:generate
npm run typecheck
npm run typecheck:server
npm run build
npx --no-install prisma migrate deploy --schema prisma/schema.prisma
npm run start
```

Run the migration only after the persistent disk is mounted and the pre-release
SQLite backup is complete. Phase G does not perform a real deployment,
provision a service or disk, enter secrets, or run a production migration.
