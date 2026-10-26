-- EVENTFLOW Phase B integrity guards.
--
-- The Event fee migration is intentionally additive.  The applied foundation
-- migration is left untouched, existing rows are copied, and all existing
-- foreign-key relationships are recreated by the table copy.

PRAGMA defer_foreign_keys = ON;
PRAGMA foreign_keys = OFF;

-- Prisma's original field was a REAL amount in major currency units.  Rename
-- it first so SQLite also carries the new name through the old table's
-- constraint definition, then rebuild the table with INTEGER affinity.  The
-- CASE deliberately produces NULL for a value that cannot be represented as
-- an exact, non-negative minor-unit integer; the NOT NULL constraint aborts
-- the migration instead of silently rounding it.
ALTER TABLE "Event" RENAME COLUMN "registrationFee" TO "registrationFeeMinor";

CREATE TABLE "new_Event" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT,
    "shortDescription" TEXT,
    "description" TEXT,
    "coverImageUrl" TEXT,
    "category" TEXT,
    "eventType" TEXT NOT NULL,
    "startAt" DATETIME NOT NULL,
    "endAt" DATETIME NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "venueName" TEXT,
    "venueAddress" TEXT,
    "meetingUrl" TEXT,
    "capacity" INTEGER NOT NULL,
    "registrationOpensAt" DATETIME,
    "registrationClosesAt" DATETIME,
    "registrationFeeMinor" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "visibility" TEXT NOT NULL DEFAULT 'public',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Event_type_valid" CHECK ("eventType" IN ('in_person', 'online', 'hybrid')),
    CONSTRAINT "Event_capacity_positive" CHECK ("capacity" > 0),
    CONSTRAINT "Event_fee_nonnegative" CHECK ("registrationFeeMinor" >= 0),
    CONSTRAINT "Event_visibility_valid" CHECK ("visibility" IN ('public', 'private')),
    CONSTRAINT "Event_status_valid" CHECK ("status" IN ('draft', 'published', 'cancelled', 'completed')),
    CONSTRAINT "Event_end_after_start" CHECK ("endAt" > "startAt"),
    CONSTRAINT "Event_registration_window_valid" CHECK (
      ("registrationOpensAt" IS NULL OR "registrationOpensAt" <= "startAt") AND
      ("registrationClosesAt" IS NULL OR "registrationClosesAt" <= "startAt") AND
      ("registrationOpensAt" IS NULL OR "registrationClosesAt" IS NULL OR "registrationOpensAt" < "registrationClosesAt")
    ),
    CONSTRAINT "Event_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "new_Event" (
    "id",
    "organizerId",
    "title",
    "slug",
    "shortDescription",
    "description",
    "coverImageUrl",
    "category",
    "eventType",
    "startAt",
    "endAt",
    "timezone",
    "venueName",
    "venueAddress",
    "meetingUrl",
    "capacity",
    "registrationOpensAt",
    "registrationClosesAt",
    "registrationFeeMinor",
    "currency",
    "visibility",
    "status",
    "createdAt",
    "updatedAt"
)
SELECT
    "id",
    "organizerId",
    "title",
    "slug",
    "shortDescription",
    "description",
    "coverImageUrl",
    "category",
    "eventType",
    "startAt",
    "endAt",
    "timezone",
    "venueName",
    "venueAddress",
    "meetingUrl",
    "capacity",
    "registrationOpensAt",
    "registrationClosesAt",
    CASE
      WHEN "registrationFeeMinor" >= 0
       -- A REAL such as 0.29 can be a few ulps below its decimal value;
       -- allow only that representation noise, never a real fraction of a
       -- minor unit.
       AND abs("registrationFeeMinor" * 100 - round("registrationFeeMinor" * 100)) < 0.000000001
       AND round("registrationFeeMinor" * 100) <= 9223372036854775807
      THEN CAST(round("registrationFeeMinor" * 100) AS INTEGER)
      ELSE NULL
    END,
    "currency",
    "visibility",
    "status",
    "createdAt",
    "updatedAt"
FROM "Event";

DROP TABLE "Event";
ALTER TABLE "new_Event" RENAME TO "Event";

CREATE UNIQUE INDEX "Event_slug_key" ON "Event"("slug");
CREATE INDEX "Event_organizerId_createdAt_idx" ON "Event"("organizerId", "createdAt");
CREATE INDEX "Event_status_visibility_startAt_idx" ON "Event"("status", "visibility", "startAt");

-- The schema's @unique email index is retained for Prisma compatibility.  The
-- expression index closes the case/outer-whitespace gap for all canonical
-- emails accepted by the triggers below.
CREATE UNIQUE INDEX "User_email_canonical_key" ON "User"(lower(trim("email")));

-- Server code canonicalizes before writing; the database rejects bypasses.
CREATE TRIGGER "User_email_normalized_insert"
BEFORE INSERT ON "User"
WHEN length(trim(NEW."email")) = 0 OR NEW."email" IS NOT lower(trim(NEW."email"))
BEGIN
  SELECT RAISE(ABORT, 'User email must be lowercase and trimmed');
END;

CREATE TRIGGER "User_email_normalized_update"
BEFORE UPDATE OF "email" ON "User"
WHEN length(trim(NEW."email")) = 0 OR NEW."email" IS NOT lower(trim(NEW."email"))
BEGIN
  SELECT RAISE(ABORT, 'User email must be lowercase and trimmed');
END;

-- Identity-bearing foreign-key columns are immutable.  This keeps historical
-- registrations/audit rows attached to the same entities for their lifetime.
CREATE TRIGGER "User_id_immutable"
BEFORE UPDATE OF "id" ON "User"
WHEN NEW."id" IS NOT OLD."id"
BEGIN
  SELECT RAISE(ABORT, 'User identity is immutable');
END;

CREATE TRIGGER "Profile_user_id_immutable"
BEFORE UPDATE OF "userId" ON "Profile"
WHEN NEW."userId" IS NOT OLD."userId"
BEGIN
  SELECT RAISE(ABORT, 'Profile user identity is immutable');
END;

CREATE TRIGGER "UserPreferences_user_id_immutable"
BEFORE UPDATE OF "userId" ON "UserPreferences"
WHEN NEW."userId" IS NOT OLD."userId"
BEGIN
  SELECT RAISE(ABORT, 'User preferences identity is immutable');
END;

CREATE TRIGGER "Event_id_immutable"
BEFORE UPDATE OF "id" ON "Event"
WHEN NEW."id" IS NOT OLD."id"
BEGIN
  SELECT RAISE(ABORT, 'Event identity is immutable');
END;

CREATE TRIGGER "Event_organizer_immutable"
BEFORE UPDATE OF "organizerId" ON "Event"
WHEN NEW."organizerId" IS NOT OLD."organizerId"
BEGIN
  SELECT RAISE(ABORT, 'Event organizer ownership is immutable');
END;

CREATE TRIGGER "Registration_id_immutable"
BEFORE UPDATE OF "id" ON "Registration"
WHEN NEW."id" IS NOT OLD."id"
BEGIN
  SELECT RAISE(ABORT, 'Registration identity is immutable');
END;

CREATE TRIGGER "Registration_event_attendee_immutable"
BEFORE UPDATE OF "eventId", "attendeeId" ON "Registration"
WHEN NEW."eventId" IS NOT OLD."eventId" OR NEW."attendeeId" IS NOT OLD."attendeeId"
BEGIN
  SELECT RAISE(ABORT, 'Registration event and attendee identity are immutable');
END;

CREATE TRIGGER "Attendance_registration_immutable"
BEFORE UPDATE OF "registrationId" ON "Attendance"
WHEN NEW."registrationId" IS NOT OLD."registrationId"
BEGIN
  SELECT RAISE(ABORT, 'Attendance registration identity is immutable');
END;

-- SQLite INTEGER affinity still permits a REAL value when the value has a
-- fractional part.  Keep the Phase A money invariant at the database edge.
CREATE TRIGGER "Event_registration_fee_minor_insert"
BEFORE INSERT ON "Event"
WHEN typeof(NEW."registrationFeeMinor") <> 'integer' OR NEW."registrationFeeMinor" < 0
BEGIN
  SELECT RAISE(ABORT, 'registrationFeeMinor must be a non-negative integer');
END;

CREATE TRIGGER "Event_registration_fee_minor_update"
BEFORE UPDATE OF "registrationFeeMinor" ON "Event"
WHEN typeof(NEW."registrationFeeMinor") <> 'integer' OR NEW."registrationFeeMinor" < 0
BEGIN
  SELECT RAISE(ABORT, 'registrationFeeMinor must be a non-negative integer');
END;

-- Registration eligibility deliberately uses julianday() rather than lexical
-- DATETIME comparison.  Prisma SQLite DateTime values are text and may carry
-- RFC3339 T/Z or millisecond forms, while CURRENT_TIMESTAMP is UTC text with
-- second precision; julianday() normalizes both without a text/numeric mix.
-- These guards apply to new active registrations and reactivation only.  They
-- do not rewrite or invalidate historical active rows already in the database.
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
      AND julianday(e."startAt") > julianday('now')
      AND (e."registrationOpensAt" IS NULL OR julianday(e."registrationOpensAt") <= julianday('now'))
      AND (e."registrationClosesAt" IS NULL OR julianday(e."registrationClosesAt") > julianday('now'))
  );

  SELECT RAISE(ABORT, 'Event capacity reached')
  WHERE EXISTS (
    SELECT 1
    FROM "Event" AS e
    WHERE e."id" = NEW."eventId"
      AND (
        SELECT COUNT(*)
        FROM "Registration" AS r
        WHERE r."eventId" = NEW."eventId"
          AND r."status" = 'registered'
      ) >= e."capacity"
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
      AND julianday(e."startAt") > julianday('now')
      AND (e."registrationOpensAt" IS NULL OR julianday(e."registrationOpensAt") <= julianday('now'))
      AND (e."registrationClosesAt" IS NULL OR julianday(e."registrationClosesAt") > julianday('now'))
  );

  SELECT RAISE(ABORT, 'Event capacity reached')
  WHERE EXISTS (
    SELECT 1
    FROM "Event" AS e
    WHERE e."id" = NEW."eventId"
      AND (
        SELECT COUNT(*)
        FROM "Registration" AS r
        WHERE r."eventId" = NEW."eventId"
          AND r."status" = 'registered'
          AND r."id" <> OLD."id"
      ) >= e."capacity"
  );
END;

CREATE TRIGGER "Event_capacity_lower_bound"
BEFORE UPDATE OF "capacity" ON "Event"
WHEN NEW."capacity" < OLD."capacity"
BEGIN
  SELECT RAISE(ABORT, 'Event capacity cannot be lower than active registrations')
  WHERE NEW."capacity" < (
    SELECT COUNT(*)
    FROM "Registration" AS r
    WHERE r."eventId" = OLD."id"
      AND r."status" = 'registered'
  );
END;

-- UserPreferences notification JSON is a closed object of boolean flags.
-- json_each() is fed a safe fallback so malformed JSON is handled by the
-- dedicated trigger rather than producing an implementation-dependent error.
CREATE TRIGGER "UserPreferences_notification_json_insert"
BEFORE INSERT ON "UserPreferences"
WHEN json_valid(COALESCE(NEW."notificationPreferences", '')) = 0
BEGIN
  SELECT RAISE(ABORT, 'notificationPreferences must be valid JSON');
END;

CREATE TRIGGER "UserPreferences_notification_json_update"
BEFORE UPDATE OF "notificationPreferences" ON "UserPreferences"
WHEN json_valid(COALESCE(NEW."notificationPreferences", '')) = 0
BEGIN
  SELECT RAISE(ABORT, 'notificationPreferences must be valid JSON');
END;

CREATE TRIGGER "UserPreferences_notification_object_insert"
BEFORE INSERT ON "UserPreferences"
WHEN json_valid(COALESCE(NEW."notificationPreferences", '')) = 1
 AND CASE
       WHEN json_valid(COALESCE(NEW."notificationPreferences", '')) = 1
       THEN json_type(NEW."notificationPreferences")
       ELSE NULL
     END <> 'object'
BEGIN
  SELECT RAISE(ABORT, 'notificationPreferences must be a JSON object');
END;

CREATE TRIGGER "UserPreferences_notification_object_update"
BEFORE UPDATE OF "notificationPreferences" ON "UserPreferences"
WHEN json_valid(COALESCE(NEW."notificationPreferences", '')) = 1
 AND CASE
       WHEN json_valid(COALESCE(NEW."notificationPreferences", '')) = 1
       THEN json_type(NEW."notificationPreferences")
       ELSE NULL
     END <> 'object'
BEGIN
  SELECT RAISE(ABORT, 'notificationPreferences must be a JSON object');
END;

CREATE TRIGGER "UserPreferences_notification_flags_insert"
BEFORE INSERT ON "UserPreferences"
WHEN json_valid(COALESCE(NEW."notificationPreferences", '')) = 1
 AND CASE
       WHEN json_valid(COALESCE(NEW."notificationPreferences", '')) = 1
       THEN json_type(NEW."notificationPreferences")
       ELSE NULL
     END = 'object'
 AND EXISTS (
   SELECT 1
   FROM json_each(
     CASE
       WHEN json_valid(COALESCE(NEW."notificationPreferences", '')) = 1
       THEN NEW."notificationPreferences"
       ELSE '{}'
     END
   ) AS item
   WHERE item."key" NOT IN ('registration_activity', 'event_reminders', 'weekly_summary')
      OR item."type" NOT IN ('true', 'false')
 )
BEGIN
  SELECT RAISE(ABORT, 'notificationPreferences contains an unknown or non-boolean flag');
END;

CREATE TRIGGER "UserPreferences_notification_flags_update"
BEFORE UPDATE OF "notificationPreferences" ON "UserPreferences"
WHEN json_valid(COALESCE(NEW."notificationPreferences", '')) = 1
 AND CASE
       WHEN json_valid(COALESCE(NEW."notificationPreferences", '')) = 1
       THEN json_type(NEW."notificationPreferences")
       ELSE NULL
     END = 'object'
 AND EXISTS (
   SELECT 1
   FROM json_each(
     CASE
       WHEN json_valid(COALESCE(NEW."notificationPreferences", '')) = 1
       THEN NEW."notificationPreferences"
       ELSE '{}'
     END
   ) AS item
   WHERE item."key" NOT IN ('registration_activity', 'event_reminders', 'weekly_summary')
      OR item."type" NOT IN ('true', 'false')
 )
BEGIN
  SELECT RAISE(ABORT, 'notificationPreferences contains an unknown or non-boolean flag');
END;

-- Audit metadata has the same JSON object boundary, but its keys are not
-- closed because audit action types may add metadata over time.
CREATE TRIGGER "ActivityLog_metadata_json_insert"
BEFORE INSERT ON "ActivityLog"
WHEN json_valid(COALESCE(NEW."metadata", '')) = 0
BEGIN
  SELECT RAISE(ABORT, 'ActivityLog metadata must be valid JSON');
END;

CREATE TRIGGER "ActivityLog_metadata_json_update"
BEFORE UPDATE OF "metadata" ON "ActivityLog"
WHEN json_valid(COALESCE(NEW."metadata", '')) = 0
BEGIN
  SELECT RAISE(ABORT, 'ActivityLog metadata must be valid JSON');
END;

CREATE TRIGGER "ActivityLog_metadata_object_insert"
BEFORE INSERT ON "ActivityLog"
WHEN json_valid(COALESCE(NEW."metadata", '')) = 1
 AND CASE
       WHEN json_valid(COALESCE(NEW."metadata", '')) = 1
       THEN json_type(NEW."metadata")
       ELSE NULL
     END <> 'object'
BEGIN
  SELECT RAISE(ABORT, 'ActivityLog metadata must be a JSON object');
END;

CREATE TRIGGER "ActivityLog_metadata_object_update"
BEFORE UPDATE OF "metadata" ON "ActivityLog"
WHEN json_valid(COALESCE(NEW."metadata", '')) = 1
 AND CASE
       WHEN json_valid(COALESCE(NEW."metadata", '')) = 1
       THEN json_type(NEW."metadata")
       ELSE NULL
     END <> 'object'
BEGIN
  SELECT RAISE(ABORT, 'ActivityLog metadata must be a JSON object');
END;

PRAGMA foreign_keys = ON;
PRAGMA defer_foreign_keys = OFF;
