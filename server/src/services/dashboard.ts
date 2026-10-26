import { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { badRequest } from "../errors.js";
import type { AnalyticsQuery } from "../schemas/events.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ANALYTICS_DAYS = 366;
const BREAKDOWN_LIMIT = 100;

type CalendarRange = {
  from: string;
  to: string;
  fromDate: Date;
  toExclusive: Date;
  days: number;
};

type Summary = {
  total_events: number;
  total_registrations: number;
  active_registrations: number;
  cancelled_registrations: number;
  capacity: number;
  capacity_registrations: number;
  checked_in_attendees: number;
  eligible_attendees: number;
  fill_rate_percent: number | null;
  attendance_rate_percent: number | null;
};

type CountRow = { count: number | bigint };
type StatusRow = { status: string; count: number | bigint };
type DailyRow = { date: string; count: number | bigint };
type EventBreakdownRow = {
  event_id: string;
  title: string;
  registrations: number | bigint;
  active_registrations: number | bigint;
  cancelled_registrations: number | bigint;
};
type CategoryRow = { category: string | null; events: number | bigint };

const EVENT_DATE = (column: string) => Prisma.raw(`CASE WHEN typeof(${column}) = 'integer' THEN datetime(${column} / 1000.0, 'unixepoch') ELSE datetime(${column}) END`);
const EVENT_DAY = (column: string) => Prisma.raw(`strftime('%Y-%m-%d', CASE WHEN typeof(${column}) = 'integer' THEN datetime(${column} / 1000.0, 'unixepoch') ELSE datetime(${column}) END)`);

function numberValue(value: number | bigint | null | undefined): number {
  return typeof value === "bigint" ? Number(value) : value ?? 0;
}

function dateText(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function startOfDay(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function shiftDate(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

function resolveRange(query: AnalyticsQuery): CalendarRange {
  const today = startOfDay(dateText(new Date()));
  const fromDate = query.from
    ? startOfDay(query.from)
    : shiftDate(query.to ? startOfDay(query.to) : today, -29);
  const toDate = query.to
    ? startOfDay(query.to)
    : query.from
      ? shiftDate(startOfDay(query.from), 29)
      : today;
  const days = Math.round((toDate.getTime() - fromDate.getTime()) / DAY_MS) + 1;
  if (fromDate > toDate) throw badRequest("from must be on or before to.");
  if (days > MAX_ANALYTICS_DAYS) throw badRequest(`The analytics range cannot exceed ${MAX_ANALYTICS_DAYS} days.`);
  return {
    from: dateText(fromDate),
    to: dateText(toDate),
    fromDate,
    toExclusive: shiftDate(toDate, 1),
    days,
  };
}

function previousRange(range: CalendarRange): CalendarRange {
  const toDate = shiftDate(range.fromDate, -1);
  const fromDate = shiftDate(toDate, -(range.days - 1));
  return {
    from: dateText(fromDate),
    to: dateText(toDate),
    fromDate,
    toExclusive: range.fromDate,
    days: range.days,
  };
}

function dateParameters(range: CalendarRange): [string, string] {
  // Prisma serializes SQLite DateTime values as Unix milliseconds. Use ISO
  // strings inside SQLite datetime() so the comparison is stable across
  // SQLite driver versions and test/dev databases.
  return [range.fromDate.toISOString(), range.toExclusive.toISOString()];
}

function roundPercent(value: number): number {
  return Math.round(value * 100) / 100;
}

function rate(numerator: number, denominator: number): number | null {
  return denominator > 0 ? roundPercent((numerator / denominator) * 100) : null;
}

function relativePercent(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return roundPercent(((current - previous) / previous) * 100);
}

function asSummaryComparison(current: Summary, previous: Summary): Record<keyof Summary, number | null> {
  return {
    total_events: relativePercent(current.total_events, previous.total_events),
    total_registrations: relativePercent(current.total_registrations, previous.total_registrations),
    active_registrations: relativePercent(current.active_registrations, previous.active_registrations),
    cancelled_registrations: relativePercent(current.cancelled_registrations, previous.cancelled_registrations),
    capacity: relativePercent(current.capacity, previous.capacity),
    capacity_registrations: relativePercent(current.capacity_registrations, previous.capacity_registrations),
    checked_in_attendees: relativePercent(current.checked_in_attendees, previous.checked_in_attendees),
    eligible_attendees: relativePercent(current.eligible_attendees, previous.eligible_attendees),
    fill_rate_percent: relativePercent(current.fill_rate_percent, previous.fill_rate_percent),
    attendance_rate_percent: relativePercent(current.attendance_rate_percent, previous.attendance_rate_percent),
  };
}

async function countEvents(userId: string, range: CalendarRange): Promise<number> {
  const [from, to] = dateParameters(range);
  const rows = await prisma.$queryRaw<CountRow[]>`
    SELECT COUNT(*) AS count
    FROM "Event"
    WHERE "organizerId" = ${userId}
      AND ${EVENT_DATE('"createdAt"')} >= datetime(${from})
      AND ${EVENT_DATE('"createdAt"')} < datetime(${to})
  `;
  return numberValue(rows[0]?.count);
}

async function registrationStatusCounts(userId: string, range: CalendarRange): Promise<{ total: number; active: number; cancelled: number }> {
  const [from, to] = dateParameters(range);
  const rows = await prisma.$queryRaw<StatusRow[]>`
    SELECT r."status" AS status, COUNT(*) AS count
    FROM "Registration" r
    INNER JOIN "Event" e ON e."id" = r."eventId"
    WHERE e."organizerId" = ${userId}
      AND ${EVENT_DATE('r."createdAt"')} >= datetime(${from})
      AND ${EVENT_DATE('r."createdAt"')} < datetime(${to})
    GROUP BY r."status"
  `;
  const active = numberValue(rows.find((row) => row.status === "registered")?.count);
  const cancelled = numberValue(rows.find((row) => row.status === "cancelled")?.count);
  return { total: active + cancelled, active, cancelled };
}

async function statusCounts(userId: string, range: CalendarRange) {
  const [from, to] = dateParameters(range);
  const [eventRows, registrationRows] = await Promise.all([
    prisma.$queryRaw<StatusRow[]>`
      SELECT e."status" AS status, COUNT(*) AS count
      FROM "Event" e
      WHERE e."organizerId" = ${userId}
        AND ${EVENT_DATE('e."createdAt"')} >= datetime(${from})
        AND ${EVENT_DATE('e."createdAt"')} < datetime(${to})
      GROUP BY e."status"
    `,
    prisma.$queryRaw<StatusRow[]>`
      SELECT r."status" AS status, COUNT(*) AS count
      FROM "Registration" r
      INNER JOIN "Event" e ON e."id" = r."eventId"
      WHERE e."organizerId" = ${userId}
        AND ${EVENT_DATE('r."createdAt"')} >= datetime(${from})
        AND ${EVENT_DATE('r."createdAt"')} < datetime(${to})
      GROUP BY r."status"
    `,
  ]);
  const eventValue = (status: string) => numberValue(eventRows.find((row) => row.status === status)?.count);
  const registrationValue = (status: string) => numberValue(registrationRows.find((row) => row.status === status)?.count);
  return {
    events: {
      draft: eventValue("draft"),
      published: eventValue("published"),
      cancelled: eventValue("cancelled"),
      completed: eventValue("completed"),
    },
    registrations: {
      registered: registrationValue("registered"),
      cancelled: registrationValue("cancelled"),
    },
  };
}

async function scheduledCapacity(userId: string, range: CalendarRange): Promise<{ capacity: number; registrations: number }> {
  const [from, to] = dateParameters(range);
  const rows = await prisma.$queryRaw<CountRow[]>`
    SELECT COALESCE(SUM(e."capacity"), 0) AS count
    FROM "Event" e
    WHERE e."organizerId" = ${userId}
      AND e."status" IN ('published', 'completed')
      AND ${EVENT_DATE('e."startAt"')} >= datetime(${from})
      AND ${EVENT_DATE('e."startAt"')} < datetime(${to})
  `;
  const registrationRows = await prisma.$queryRaw<CountRow[]>`
    SELECT COUNT(*) AS count
    FROM "Registration" r
    INNER JOIN "Event" e ON e."id" = r."eventId"
    WHERE e."organizerId" = ${userId}
      AND e."status" IN ('published', 'completed')
      AND ${EVENT_DATE('e."startAt"')} >= datetime(${from})
      AND ${EVENT_DATE('e."startAt"')} < datetime(${to})
      AND r."status" = 'registered'
  `;
  return { capacity: numberValue(rows[0]?.count), registrations: numberValue(registrationRows[0]?.count) };
}

async function endedAttendance(userId: string, range: CalendarRange): Promise<{ present: number; eligible: number }> {
  const now = new Date().toISOString();
  const [from, to] = dateParameters(range);
  const base = Prisma.sql`
    INNER JOIN "Event" e ON e."id" = r."eventId"
    INNER JOIN "Attendance" a ON a."registrationId" = r."id"
    WHERE e."organizerId" = ${userId}
      AND e."status" IN ('published', 'completed')
      AND ${EVENT_DATE('e."endAt"')} >= datetime(${from})
      AND ${EVENT_DATE('e."endAt"')} < datetime(${to})
      AND ${EVENT_DATE('e."endAt"')} <= datetime(${now})
      AND r."status" = 'registered'
  `;
  const eligibleRows = await prisma.$queryRaw<CountRow[]>`
    SELECT COUNT(*) AS count
    FROM "Registration" r
    INNER JOIN "Event" e ON e."id" = r."eventId"
    WHERE e."organizerId" = ${userId}
      AND e."status" IN ('published', 'completed')
      AND ${EVENT_DATE('e."endAt"')} >= datetime(${from})
      AND ${EVENT_DATE('e."endAt"')} < datetime(${to})
      AND ${EVENT_DATE('e."endAt"')} <= datetime(${now})
      AND r."status" = 'registered'
  `;
  const presentRows = await prisma.$queryRaw<CountRow[]>`
    SELECT COUNT(*) AS count
    FROM "Registration" r
    ${base}
    AND a."markedPresent" = 1
  `;
  return { eligible: numberValue(eligibleRows[0]?.count), present: numberValue(presentRows[0]?.count) };
}

async function summaryFor(userId: string, range: CalendarRange): Promise<Summary> {
  const [totalEvents, registrationCounts, capacity, attendance] = await Promise.all([
    countEvents(userId, range),
    registrationStatusCounts(userId, range),
    scheduledCapacity(userId, range),
    endedAttendance(userId, range),
  ]);
  return {
    total_events: totalEvents,
    total_registrations: registrationCounts.total,
    active_registrations: registrationCounts.active,
    cancelled_registrations: registrationCounts.cancelled,
    capacity: capacity.capacity,
    capacity_registrations: capacity.registrations,
    checked_in_attendees: attendance.present,
    eligible_attendees: attendance.eligible,
    fill_rate_percent: rate(capacity.registrations, capacity.capacity),
    attendance_rate_percent: rate(attendance.present, attendance.eligible),
  };
}

async function dailyCounts(userId: string, range: CalendarRange): Promise<Array<{ date: string; events: number; registrations: number }>> {
  const [from, to] = dateParameters(range);
  const [eventRows, registrationRows] = await Promise.all([
    prisma.$queryRaw<DailyRow[]>`
      SELECT ${EVENT_DAY('"createdAt"')} AS date, COUNT(*) AS count
      FROM "Event"
      WHERE "organizerId" = ${userId}
        AND ${EVENT_DATE('"createdAt"')} >= datetime(${from})
        AND ${EVENT_DATE('"createdAt"')} < datetime(${to})
      GROUP BY ${EVENT_DAY('"createdAt"')}
    `,
    prisma.$queryRaw<DailyRow[]>`
      SELECT ${EVENT_DAY('r."createdAt"')} AS date, COUNT(*) AS count
      FROM "Registration" r
      INNER JOIN "Event" e ON e."id" = r."eventId"
      WHERE e."organizerId" = ${userId}
        AND ${EVENT_DATE('r."createdAt"')} >= datetime(${from})
        AND ${EVENT_DATE('r."createdAt"')} < datetime(${to})
      GROUP BY ${EVENT_DAY('r."createdAt"')}
    `,
  ]);
  const eventMap = new Map(eventRows.map((row) => [row.date, numberValue(row.count)]));
  const registrationMap = new Map(registrationRows.map((row) => [row.date, numberValue(row.count)]));
  return Array.from({ length: range.days }, (_, index) => {
    const date = dateText(shiftDate(range.fromDate, index));
    return { date, events: eventMap.get(date) ?? 0, registrations: registrationMap.get(date) ?? 0 };
  });
}

async function registrationsByEvent(userId: string, range: CalendarRange) {
  const [from, to] = dateParameters(range);
  const [rows, totalRows] = await Promise.all([
    prisma.$queryRaw<EventBreakdownRow[]>`
      SELECT
        e."id" AS event_id,
        e."title" AS title,
        COUNT(r."id") AS registrations,
        SUM(CASE WHEN r."status" = 'registered' THEN 1 ELSE 0 END) AS active_registrations,
        SUM(CASE WHEN r."status" = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_registrations
      FROM "Registration" r
      INNER JOIN "Event" e ON e."id" = r."eventId"
      WHERE e."organizerId" = ${userId}
        AND ${EVENT_DATE('r."createdAt"')} >= datetime(${from})
        AND ${EVENT_DATE('r."createdAt"')} < datetime(${to})
      GROUP BY e."id", e."title"
      ORDER BY registrations DESC, e."id" ASC
      LIMIT ${BREAKDOWN_LIMIT + 1}
    `,
    prisma.$queryRaw<CountRow[]>`
      SELECT COUNT(*) AS count
      FROM (
        SELECT r."eventId"
        FROM "Registration" r
        INNER JOIN "Event" e ON e."id" = r."eventId"
        WHERE e."organizerId" = ${userId}
          AND ${EVENT_DATE('r."createdAt"')} >= datetime(${from})
          AND ${EVENT_DATE('r."createdAt"')} < datetime(${to})
        GROUP BY r."eventId"
      )
    `,
  ]);
  return {
    rows: rows.slice(0, BREAKDOWN_LIMIT).map((row) => ({
      event_id: row.event_id,
      title: row.title,
      registrations: numberValue(row.registrations),
      active_registrations: numberValue(row.active_registrations),
      cancelled_registrations: numberValue(row.cancelled_registrations),
    })),
    total: numberValue(totalRows[0]?.count),
    truncated: numberValue(totalRows[0]?.count) > BREAKDOWN_LIMIT,
  };
}

async function categoryDistribution(userId: string, range: CalendarRange) {
  const [from, to] = dateParameters(range);
  const [rows, totalRows] = await Promise.all([
    prisma.$queryRaw<CategoryRow[]>`
      SELECT e."category" AS category, COUNT(*) AS events
      FROM "Event" e
      WHERE e."organizerId" = ${userId}
        AND ${EVENT_DATE('e."createdAt"')} >= datetime(${from})
        AND ${EVENT_DATE('e."createdAt"')} < datetime(${to})
      GROUP BY e."category"
      ORDER BY events DESC, category ASC
      LIMIT ${BREAKDOWN_LIMIT + 1}
    `,
    prisma.$queryRaw<CountRow[]>`
      SELECT COUNT(*) AS count
      FROM (
        SELECT e."category"
        FROM "Event" e
        WHERE e."organizerId" = ${userId}
          AND ${EVENT_DATE('e."createdAt"')} >= datetime(${from})
          AND ${EVENT_DATE('e."createdAt"')} < datetime(${to})
        GROUP BY e."category"
      )
    `,
  ]);
  return {
    rows: rows.slice(0, BREAKDOWN_LIMIT).map((row) => ({ category: row.category?.trim() || "Uncategorised", events: numberValue(row.events) })),
    total: numberValue(totalRows[0]?.count),
    truncated: numberValue(totalRows[0]?.count) > BREAKDOWN_LIMIT,
  };
}

async function analyticsTrends(userId: string) {
  const today = startOfDay(dateText(new Date()));
  const current: CalendarRange = { from: dateText(shiftDate(today, -29)), to: dateText(today), fromDate: shiftDate(today, -29), toExclusive: shiftDate(today, 1), days: 30 };
  const previous: CalendarRange = { from: dateText(shiftDate(today, -59)), to: dateText(shiftDate(today, -30)), fromDate: shiftDate(today, -59), toExclusive: shiftDate(today, -29), days: 30 };
  const [currentSummary, previousSummary] = await Promise.all([summaryFor(userId, current), summaryFor(userId, previous)]);
  return {
    events: relativePercent(currentSummary.total_events, previousSummary.total_events),
    registrations: relativePercent(currentSummary.total_registrations, previousSummary.total_registrations),
    attendance: null,
  };
}

export async function getDashboardMetrics(userId: string) {
  const now = new Date();
  const eventWhere = { organizerId: userId };
  const [totalEvents, publishedEvents, draftEvents, cancelledEvents, upcomingEvents, activeRegistrations, totalRegistrations, checkedIn, totalCapacity, trends] = await Promise.all([
    prisma.event.count({ where: eventWhere }),
    prisma.event.count({ where: { ...eventWhere, status: "published" } }),
    prisma.event.count({ where: { ...eventWhere, status: "draft" } }),
    prisma.event.count({ where: { ...eventWhere, status: "cancelled" } }),
    prisma.event.count({ where: { ...eventWhere, status: "published", startAt: { gt: now } } }),
    prisma.registration.count({ where: { status: "registered", event: eventWhere } }),
    prisma.registration.count({ where: { event: eventWhere } }),
    prisma.attendance.count({ where: { markedPresent: true, registration: { event: eventWhere } } }),
    prisma.event.aggregate({ where: eventWhere, _sum: { capacity: true } }),
    analyticsTrends(userId),
  ]);
  const capacity = totalCapacity._sum.capacity ?? 0;
  return {
    metrics: {
      total_events: totalEvents,
      published_events: publishedEvents,
      draft_events: draftEvents,
      cancelled_events: cancelledEvents,
      upcoming_events: upcomingEvents,
      active_registrations: activeRegistrations,
      total_registrations: totalRegistrations,
      checked_in_attendees: checkedIn,
      total_capacity: capacity,
      fill_rate_percent: capacity > 0 ? Math.round((activeRegistrations / capacity) * 10000) / 100 : null,
      trends,
    },
  };
}

export async function getDashboardAnalytics(userId: string, query: AnalyticsQuery) {
  const range = resolveRange(query);
  const previous = previousRange(range);
  const [current, previousSummary, currentStatuses, daily, eventBreakdown, categories] = await Promise.all([
    summaryFor(userId, range),
    summaryFor(userId, previous),
    statusCounts(userId, range),
    dailyCounts(userId, range),
    registrationsByEvent(userId, range),
    categoryDistribution(userId, range),
  ]);
  return {
    range: { from: range.from, to: range.to },
    previous_range: { from: previous.from, to: previous.to },
    timezone: "UTC",
    selected_range: { from: range.from, to: range.to },
    summary: {
      current,
      previous: previousSummary,
      comparison: asSummaryComparison(current, previousSummary),
    },
    status_counts: currentStatuses,
    daily_series: daily,
    registrations_by_event: eventBreakdown.rows,
    category_distribution: categories.rows,
    breakdown_limit: BREAKDOWN_LIMIT,
    registrations_by_event_total: eventBreakdown.total,
    category_distribution_total: categories.total,
    breakdowns_truncated: {
      registrations_by_event: eventBreakdown.truncated,
      category_distribution: categories.truncated,
    },
  };
}
