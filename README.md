# EVENTFLOW

EVENTFLOW is an event management platform for organizers and attendees. Organizers can create and publish events, manage registrations and attendance, and review activity and analytics. Attendees can discover public events and register.

## Features

- Public event directory with event details and category filters
- Organizer accounts and protected dashboards
- Event creation, editing, draft and publishing workflows
- In-person, online, and hybrid event details, including timezone-aware schedules
- JPEG, PNG, and WebP cover image uploads (up to 5 MB), as well as external image URLs
- Registration and capacity management
- Attendance tracking and organizer-scoped CSV exports
- Historical analytics, dashboard activity, and calendar views
- Persisted profile, notification, and appearance preferences
- Responsive interface with light and dark themes

**Payments and email:** Paid events can display a registration price, but checkout and payment collection are not implemented. Notification preferences are stored, but no email delivery service is configured.

## Technology

- React 19, TypeScript, React Router, and Vite 8
- Tailwind CSS 4 and Lucide React
- Node.js, Express 5, Prisma 6, and SQLite
- Argon2id password hashing, HttpOnly sessions, and CSRF protection

## Requirements

- Node.js 20 or later
- npm

## Run locally

From the project root:

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Create a local environment file. On macOS/Linux:

   ```sh
   cp .env.example .env
   ```

   In PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Generate the Prisma client and apply the development migrations:

   ```sh
   npm run db:generate
   npm run db:migrate
   ```

4. Start the API and frontend in separate terminals:

   ```sh
   npm run dev:server
   ```

   ```sh
   npm run dev
   ```

5. Open [http://localhost:5173](http://localhost:5173). The frontend proxies `/api` requests to the Express API at `http://localhost:3001`.

Create an account through the application to use the organizer dashboard. The seed command does not create demo users or events.

## Environment configuration

The root `.env.example` documents the local defaults. Copy it to `.env` and keep that file out of version control. Never put database credentials or server secrets in client-side `VITE_` variables.

| Variable | Purpose | Default |
| --- | --- | --- |
| `NODE_ENV` | Runtime environment (`development`, `test`, or `production`) | `development` |
| `PORT` | Express API port | `3001` |
| `DATABASE_URL` | Prisma SQLite connection string | `file:./dev.db` |
| `UPLOAD_DIR` | Directory used to store event cover uploads | `uploads` |
| `SESSION_TTL_HOURS` | Session lifetime in hours | `168` |
| `APP_ORIGIN` | Application origin used for origin checks and security configuration | `http://localhost:5173` |
| `TRUST_PROXY` | Trusted proxy setting; use a numeric hop count behind a proxy | `false` |
| `VITE_API_BASE_URL` | Optional same-origin API base path for the browser client | Unset; Vite's `/api` proxy is used in development |

The default `DATABASE_URL` is relative to `prisma/schema.prisma`, so it resolves to `prisma/dev.db`. In production, set `DATABASE_URL` explicitly and use an HTTPS `APP_ORIGIN` with no path.

Uploaded images are served from `/uploads/event-covers/`. The upload directory should be on persistent storage in deployments so images survive restarts and releases.

## Common commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run dev:server` | Start the Express API in watch mode |
| `npm run typecheck` | Type-check the frontend and shared TypeScript project |
| `npm run typecheck:server` | Type-check the server |
| `npm run build` | Build and type-check the frontend and server |
| `npm run build:server` | Build the server TypeScript output |
| `npm run preview` | Preview the production frontend build |
| `npm run db:generate` | Generate the Prisma client |
| `npm run db:migrate` | Apply development migrations |
| `npm run test:backend` | Run the backend integration test suites |
| `npm run start` | Start the production Express server |

The production server serves both the built frontend and the API from one origin. For a production database, deploy existing migrations with:

```sh
npx --no-install prisma migrate deploy --schema prisma/schema.prisma
```

Back up a persistent SQLite database before deploying migrations.

## Security and data handling

- Passwords are hashed with Argon2id. Session tokens are opaque and issued in HttpOnly cookies.
- State-changing authenticated requests use CSRF protection.
- Organizer operations are scoped to the authenticated account; public discovery exposes only published public events.
- Uploads require authentication and CSRF protection. The server validates JPEG, PNG, or WebP content and enforces a 5 MB limit.
- Keep `.env`, database files, and uploaded files out of source control. The repository's ignore rules exclude local environment files and generated data.

## Deployment

[`render.yaml`](render.yaml) is a reference blueprint for a single-instance Render service. It builds the frontend and backend, runs Prisma migrations at startup, serves the app and API from one HTTPS origin, and mounts persistent storage at `/var/data` for SQLite and cover uploads.

Before deploying:

1. Review the service plan, persistent disk size, and region in the Render dashboard.
2. Set `APP_ORIGIN` to the service's HTTPS origin.
3. Confirm that the SQLite database and `UPLOAD_DIR` resolve to the mounted persistent disk.
4. Back up the database before applying migrations.
5. Keep the service to one instance when using local SQLite storage; multiple instances require a shared database and shared rate-limit storage.

The deployment configuration does not provision external services, create credentials, or perform a production release on your behalf.

## Tests

Run the backend integration suites with:

```sh
npm run test:backend
```

The suites use isolated temporary SQLite databases and cover authentication and CSRF, event publishing and discovery, registrations and capacity, attendance, analytics, CSV exports, uploads, timezone validation, rate limiting, and production configuration.

## Project layout

```text
prisma/       Prisma schema and SQLite migrations
server/src/   Express API, middleware, routes, and services
src/          React application, pages, components, and client services
tests/        Backend integration tests
public/       Static public assets
```
