-- Prisma 6 stores SQLite DateTime values as INTEGER Unix milliseconds.
-- Recreate registration eligibility guards with numeric-aware comparisons.

DROP TRIGGER IF EXISTS "Registration_active_insert_eligible";
DROP TRIGGER IF EXISTS "Registration_reactivation_eligible";

CREATE TRIGGER "Registration_active_insert_eligible"
BEFORE INSERT ON "Registration"
WHEN NEW."status" = 'registered'
BEGIN
  SELECT RAISE(ABORT, 'Event is not currently eligible for registration')
  WHERE NOT EXISTS (
    SELECT 1
    FROM "Event" AS e
    WHERE e."id" = NEW."eventId"
      AND e."status" = 'published'
      AND e."visibility" = 'public'
      AND (CASE WHEN typeof(e."startAt") = 'integer' THEN julianday(e."startAt" / 1000.0, 'unixepoch') ELSE julianday(e."startAt") END) > julianday('now')
      AND (e."registrationOpensAt" IS NULL OR (CASE WHEN typeof(e."registrationOpensAt") = 'integer' THEN julianday(e."registrationOpensAt" / 1000.0, 'unixepoch') ELSE julianday(e."registrationOpensAt") END) <= julianday('now'))
      AND (e."registrationClosesAt" IS NULL OR (CASE WHEN typeof(e."registrationClosesAt") = 'integer' THEN julianday(e."registrationClosesAt" / 1000.0, 'unixepoch') ELSE julianday(e."registrationClosesAt") END) > julianday('now'))
  );

  SELECT RAISE(ABORT, 'Event capacity reached')
  WHERE EXISTS (
    SELECT 1
    FROM "Event" AS e
    WHERE e."id" = NEW."eventId"
      AND (SELECT COUNT(*) FROM "Registration" AS r WHERE r."eventId" = NEW."eventId" AND r."status" = 'registered') >= e."capacity"
  );
END;

CREATE TRIGGER "Registration_reactivation_eligible"
BEFORE UPDATE OF "status" ON "Registration"
WHEN OLD."status" = 'cancelled' AND NEW."status" = 'registered'
BEGIN
  SELECT RAISE(ABORT, 'Event is not currently eligible for registration')
  WHERE NOT EXISTS (
    SELECT 1
    FROM "Event" AS e
    WHERE e."id" = NEW."eventId"
      AND e."status" = 'published'
      AND e."visibility" = 'public'
      AND (CASE WHEN typeof(e."startAt") = 'integer' THEN julianday(e."startAt" / 1000.0, 'unixepoch') ELSE julianday(e."startAt") END) > julianday('now')
      AND (e."registrationOpensAt" IS NULL OR (CASE WHEN typeof(e."registrationOpensAt") = 'integer' THEN julianday(e."registrationOpensAt" / 1000.0, 'unixepoch') ELSE julianday(e."registrationOpensAt") END) <= julianday('now'))
      AND (e."registrationClosesAt" IS NULL OR (CASE WHEN typeof(e."registrationClosesAt") = 'integer' THEN julianday(e."registrationClosesAt" / 1000.0, 'unixepoch') ELSE julianday(e."registrationClosesAt") END) > julianday('now'))
  );

  SELECT RAISE(ABORT, 'Event capacity reached')
  WHERE EXISTS (
    SELECT 1
    FROM "Event" AS e
    WHERE e."id" = NEW."eventId"
      AND (SELECT COUNT(*) FROM "Registration" AS r WHERE r."eventId" = NEW."eventId" AND r."status" = 'registered' AND r."id" <> OLD."id") >= e."capacity"
  );
END;
