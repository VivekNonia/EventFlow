# EVENTFLOW Phase E Audit

Audit date: 2026-10-20; final verification: 2026-10-20

This audit covers the Phase B–D implementation in the local React/Vite, Express,
Prisma, and SQLite architecture. It was performed before the Phase E code
changes.

## Prioritized findings

| Finding | Severity | Evidence | Remediation/status |
|---|---|---|---|
| Production accepted an HTTP `APP_ORIGIN` even though production cookies are `Secure`. | High | `server/src/config.ts`, `server/src/services/cookies.ts` | Fixed by requiring HTTPS `APP_ORIGIN` in production. |
| Production could silently fall back to the local default database path when `DATABASE_URL` was absent. | High | `server/src/config.ts`, `server/src/db.ts` | Fixed by requiring an explicit `DATABASE_URL` in production. |
| Security regression coverage did not include malformed JSON, expired sessions, production cookie flags, route rate limiting, or a restart persistence check. | High | `tests/backend/backend.test.ts`, `tests/backend/phase_c.test.ts`, `tests/backend/phase_d.test.ts` | Added in `tests/backend/phase_e.test.ts`. |
| Horizontal authorization coverage was incomplete for organizer event management, attendee records, attendance, and exports as one separate scenario. | High | Existing tests covered selected ownership cases but not the full matrix. | Added isolated cross-organizer regression coverage. |
| Rate limiting uses the default in-memory store. | Medium | `server/src/middleware/rate-limit.ts` | Safe for a single controlled process; documented as a multi-instance deployment limitation. |
| Export endpoints are streamed server-side, but browser download completion cannot be observed after the download manager takes over. | Medium | `src/services/csv-service.ts` | UI reports that a download was requested rather than claiming it was saved. |
| `npm audit` reports three high findings through the Prisma CLI dependency chain (`deepmerge-ts`). | High (dependency footprint/tooling) | `npm audit --omit=dev --audit-level=moderate` and full audit | Advisory `GHSA-ggr8-5vv4-36mx` / CWE-674 affects `deepmerge-ts <8.0.0`; installed `deepmerge-ts@7.1.5` comes from `@prisma/config@6.19.3`, which comes from `prisma@6.19.3`. The only npm fix is `prisma@7.10.1`, a major upgrade. No compatible non-breaking fix was found; not force-upgraded. |
| Existing temporary database ignore rules did not cover all Phase C/D test names and nested local debug paths. | Medium | `.gitignore`, generated test paths | Ignore patterns expanded; user data is not reset or deleted. |
| Health endpoint did not verify database readiness. | Low/Medium | `server/src/routes/health.ts` | Fixed with a lightweight database probe and a 503 response on database failure. |

## Verified controls

- Argon2id password hashes; no raw password or session-token persistence.
- Cryptographically random opaque session and CSRF tokens; only token hashes are stored.
- HttpOnly, SameSite=Lax session cookies; Secure cookies in production.
- Session expiry, logout revocation, and password-change revocation.
- CSRF double-submit validation bound to the authenticated session.
- Helmet, origin/fetch-site checks, JSON body limits, strict Zod schemas, and safe Prisma queries.
- SQLite uniqueness, capacity, eligibility, identity-immutability, and fee-integrity guards.
- Organizer ownership checks on event management, registrations, attendance, analytics, and exports.
- Batch CSV streaming, CSV quoting, and formula-injection protection.
- Isolated disposable SQLite databases for backend tests; no development database reset.

## Known deployment limits

- The default rate-limit store is process-local. This repository is suitable for one backend process only unless a shared rate-limit store is added. A load-balanced multi-instance deployment must not be treated as protected by the current limiter.
- SQLite requires persistent writable storage and an explicit backup/restore procedure. See `docs/sqlite-backup-restore.md`.
- Payment processing, email delivery, binary uploads, and password-recovery email are not implemented.
- The Prisma CLI audit finding remains until a compatible non-breaking remediation is available.

## Prisma advisory characterization

- Advisory: `GHSA-ggr8-5vv4-36mx` (`deepmerge-ts` stack exhaustion), CWE-674.
- Vulnerable range: `deepmerge-ts <8.0.0`; installed version: `7.1.5`.
- Dependency path: root `prisma@6.19.3` → `@prisma/config@6.19.3` → `deepmerge-ts@7.1.5`.
- `prisma` is declared as a development dependency, but `@prisma/client` declares an optional peer on it, so `npm ci --omit=dev --dry-run` does not remove the Prisma chain from the current install plan. `npm audit --omit=dev` therefore still reports it.
- The application server imports generated `@prisma/client` runtime code; it does not import the Prisma CLI, `@prisma/config`, or `deepmerge-ts` directly. The vulnerable merge utility is used by Prisma configuration/tooling, not by the generated query runtime path observed here.
- The package remains in the production-style install footprint, so this is not treated as “resolved because development-only.” The residual risk is reduced runtime reachability, not eliminated dependency exposure.
- The automated fix is a major Prisma upgrade to `7.10.1`; no safe compatible `6.x` fix was identified. Upgrade evaluation remains a deployment prerequisite.

## Rate-limit decision

The repository starts exactly one Express process from `server/src/index.ts`
and has no cluster, worker, or shared-store configuration. The recommended
deployment model for the current code is one API process behind the frontend.
Do not horizontally scale the API while relying on the current in-memory
limiter; add and operate a shared store first.

## Final verification

- `npm run db:generate` — passed.
- `npm run typecheck` — passed.
- `npm run typecheck:server` — passed.
- `npm run build` — passed.
- `npm run test:backend` — passed: 18 tests, 0 failures across Phases B–E.
- `npx tsx --test tests/backend/phase_e.test.ts` — passed: 5 tests, 0 failures.
- `DATABASE_URL=file:./prisma/dev.db npx prisma migrate status --schema prisma/schema.prisma` — schema up to date.
- `npm run db:seed` — passed; no records created.
- `npm audit --omit=dev --audit-level=moderate` — unresolved high Prisma CLI dependency advisory.
- `npm audit --audit-level=moderate` — unresolved high Prisma CLI dependency advisory.
- No lint or browser end-to-end script exists in `package.json`; those checks were not applicable to the available repository tooling.
- `npm ci --omit=dev --ignore-scripts --dry-run --json` — completed; the Prisma chain was not removed because of the optional peer relationship from `@prisma/client`.
- Disposable SQLite WAL backup/restore demonstration — passed; see `docs/sqlite-backup-restore.md`. Production cutover was not tested.
