# EVENTFLOW product usability audit

**Audit scope:** React/Vite frontend, Express/Prisma/SQLite backend, routes,
services, database schema, existing backend tests, and the locally running
application. No production data or destructive database operation was used.

## Verified capability matrix

| Journey | Current state | Evidence and limitation |
|---|---|---|
| Discover a published event | **Functional** | `/events` calls `GET /api/events`, supports search, category, price, loading, empty, error, retry, and opens `/events/:id`. Public API excludes drafts/private events. |
| Register and cancel | **Functional with a navigation gap** | Event detail calls the real registration APIs, prevents registration when closed/full, confirms cancellation, refreshes event/registration state, and shows toast feedback. An anonymous attendee is sent to `/login` without preserving the event route, so sign-in returns to the dashboard instead of the event. |
| View an attendee registration | **Partial** | Authenticated event detail loads `/registrations/me` and shows the current registration state. There is no dedicated attendee registrations page; the attendee must return to the event URL. |
| Create, edit, publish, and manage an event | **Functional with validation friction** | `EventEditorPage` persists drafts, edits, status transitions, timezone-aware dates, capacity, price, format, and visibility. Publishing is server-validated, but several invalid publish states are only reported after submit and draft input can be saved with incomplete required-for-publishing data. There is no separate saved-preview mode. |
| Search/filter/export attendees | **Functional** | Organizer-owned attendee list supports event selection, search, status filtering, pagination, attendance toggling, confirmation for destructive actions, and CSV export. Server ownership checks are covered by Phase D/E tests. |
| Track attendance and performance | **Functional** | Dashboard metrics, activity, calendar, and analytics use real backend data. Empty/loading/error states exist. |
| Understand the product as a new visitor | **Partial** | Landing page explains the product and has organizer/discovery CTAs, but its workspace preview is static and it has no live published-event section. A visitor must navigate to `/events` to see actual inventory. |

## Highest-impact findings

1. **P1 — Registration return path is lost after sign-in.** The public event
   detail links anonymous attendees to `/login` without `location.state.from`,
   while `AuthPage` already supports returning to a saved path. This interrupts
   the most important attendee conversion flow.
2. **P1 — Homepage does not demonstrate the real discovery workflow.** The
   homepage workspace panel is explicitly a preview, but there is no live
   upcoming-event section backed by the existing public events API.
3. **P1 — Publish validation is late and not field-specific.** The server has
   strong publish validation, but the editor mostly relies on browser `required`
   attributes and a single submit error. Users can spend time filling a form and
   learn about missing title, description, venue, meeting URL, timezone, or
   future-date requirements only after submission.
4. **P2 — No dedicated attendee registration hub.** The current event detail
   state is reliable, but attendees have no place to review their registrations
   across events. This is a product gap, not a missing backend authorization
   check.
5. **P2 — Saved preview is implicit rather than explicit.** Organizer detail
   view is a useful management preview after saving, but the editor does not
   explain that behavior or offer a clear preview action before publishing.

## Existing strengths

- Public discovery is server-backed and does not expose draft/private events.
- Organizer routes use authenticated server-side ownership checks.
- CSRF, validation, session cookies, rate limiting, and safe error responses are
  already implemented.
- Event capacity and duplicate-registration behavior are protected by the
  database and covered by backend tests.
- Loading, error, retry, empty, confirmation, focus, skip-link, and reduced-motion
  patterns are already present in the main flows.
- Analytics, attendance, activity, and CSV exports use persisted data rather than
  fabricated dashboard numbers.

## Implementation priority for this pass

1. Add a real, searchable upcoming-events section to the homepage using the
   existing public discovery API and event cards.
2. Preserve the event route through sign-in so attendees can register without
   losing context.
3. Add actionable editor validation for publish-ready fields while preserving
   incomplete drafts and server-side validation.
4. Re-run frontend/backend checks and verify the visitor, registration, and
   organizer paths locally.

## Known scope limits

- Password recovery email is intentionally unavailable; the existing Settings
  password-change flow is the supported alternative.
- Payment collection, email delivery, file uploads, and an attendee-wide
  registration dashboard are not implemented in the current product scope.
- Browser automation is subject to the current browser-control session; checks
  must be reported only when a local UI result is actually observed.

## Implemented in this pass

- Added a live homepage event directory section with real API-backed search,
  category and price filters, loading, empty, error, retry, and clear-filter
  states.
- Preserved an anonymous attendee's event URL through sign-in/sign-up using a
  short-lived session-storage return path, so the attendee comes back to the
  event detail instead of being dropped on the dashboard.
- Added publish-readiness validation in the event editor for capacity, required
  event content, future dates, venue/meeting details, timezone/date conversion,
  and paid-event pricing before sending the request.
