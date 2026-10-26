# Supabase migration design snapshot

The retired Supabase migration defined PostgreSQL tables for profiles, user
preferences, events, registrations, attendance, and activity logs. It also
defined organizer ownership rules, public-event visibility rules, RLS, trusted
audit writes, and profile provisioning.

The local replacement is now authoritative:

- `prisma/schema.prisma`
- `prisma/migrations/20261011231417_phase_b_foundation/migration.sql`
- `prisma/migrations/20261012000200_integrity_guards/migration.sql`

This document contains no credentials, tokens, or user data. The archived SQL
file is historical only and is not applied by any project script.
