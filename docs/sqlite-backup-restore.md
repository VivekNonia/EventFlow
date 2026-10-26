# EVENTFLOW SQLite backup and restore

This procedure is for the local Prisma/SQLite deployment. It is operational
guidance, not a substitute for a managed backup system.

## Before a backup

1. Confirm the effective `DATABASE_URL` and resolve its `file:` path. In local
   development the documented default is `prisma/dev.db`; production must set
   `DATABASE_URL` explicitly.
2. Stop the API gracefully (`SIGTERM` or the terminal running
   `npm run dev:server`) and wait for the process to exit. Do not copy an
   actively-written SQLite database as an ordinary file.
3. Keep backups outside the application database directory and protect them
   with the same filesystem permissions as the database.

## Backup

With the API stopped, either use the SQLite CLI:

```text
sqlite3 /path/to/eventflow.db "PRAGMA wal_checkpoint(TRUNCATE); VACUUM INTO '/secure/backups/eventflow-YYYYMMDD-HHMMSS.db';"
```

or use an equivalent SQLite backup API. The checkpoint matters when WAL mode is
enabled. If the database uses `-wal` or `-shm` sidecar files and a checkpoint
cannot be completed, preserve the main database and both sidecars together;
never copy only the main file from an active database.

The backup should be read-only or access-controlled after creation. Record the
database schema/migration version with the backup so restore validation can be
performed against the matching application version.

## Restore safely

1. Stop the API.
2. Restore into a new disposable or staging path first; do not overwrite the
   current development or production database in place.
3. Point `DATABASE_URL` at the restored copy.
4. Run `npm run db:generate` and
   `npx prisma migrate status --schema prisma/schema.prisma`.
5. Start the API and verify `GET /api/health` reports both `status: "ok"` and
   `database: "ok"`.
6. Verify representative reads and authentication before any cutover.
7. Keep the prior database untouched until the restored instance is accepted.

## Demonstration status

The procedure was demonstrated on a disposable SQLite database with Node 24's
`node:sqlite`: a WAL database was created, checkpointed, copied to a backup,
restored to a separate file, and reopened with the expected marker row. The
existing EVENTFLOW development database was not copied over, restored, reset,
or deleted. A production backup/restore cutover has not been tested.
