import type { Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { forbidden, notFound } from "../errors.js";
import type { ExportEventsQuery, ExportRegistrationQuery } from "../schemas/events.js";

const BATCH_SIZE = 500;

type CsvValue = string | number | boolean | Date | null | undefined;

function safeCsvValue(value: CsvValue): string {
  const raw = value instanceof Date ? value.toISOString() : value == null ? "" : String(value);
  // Spreadsheet applications may interpret values beginning with these
  // characters as formulas. Preserve the value while making it inert.
  const safe = /^\s*[=+\-@]/u.test(raw) ? `'${raw}` : raw;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

function csvRow(values: CsvValue[]): string {
  return `${values.map(safeCsvValue).join(",")}\r\n`;
}

async function writeChunk(res: Response, chunk: string): Promise<boolean> {
  if (res.writableEnded || res.destroyed) return false;
  return await new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (writable: boolean) => {
      if (settled) return;
      settled = true;
      res.removeListener("drain", onDrain);
      res.removeListener("close", onClose);
      res.removeListener("error", onError);
      resolve(writable && !res.writableEnded && !res.destroyed);
    };
    const onDrain = () => finish(true);
    const onClose = () => finish(false);
    const onError = () => finish(false);
    res.once("drain", onDrain);
    res.once("close", onClose);
    res.once("error", onError);
    try {
      if (res.write(chunk)) finish(true);
    } catch {
      finish(false);
    }
  });
}

function calendarStart(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function calendarEndExclusive(value: string): Date {
  const end = calendarStart(value);
  end.setUTCDate(end.getUTCDate() + 1);
  return end;
}

async function ensureOwnedEvent(eventId: string, organizerId: string): Promise<void> {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { organizerId: true } });
  if (!event) throw notFound("Event not found.");
  if (event.organizerId !== organizerId) throw forbidden("Only the event organizer can export this data.");
}

function registrationWhere(organizerId: string, query: ExportRegistrationQuery): Prisma.RegistrationWhereInput {
  const where: Prisma.RegistrationWhereInput = { event: { organizerId } };
  if (query.event_id) where.eventId = query.event_id;
  if (query.status) where.status = query.status;
  if (query.search) {
    where.OR = [
      { attendee: { email: { contains: query.search } } },
      { attendee: { profile: { fullName: { contains: query.search } } } },
      { attendee: { profile: { organizationName: { contains: query.search } } } },
    ];
  }
  return where;
}

export async function validateRegistrationExport(organizerId: string, query: ExportRegistrationQuery): Promise<void> {
  if (query.event_id) await ensureOwnedEvent(query.event_id, organizerId);
}

export async function validateEventsExport(organizerId: string, query: ExportEventsQuery): Promise<void> {
  if (query.event_id) await ensureOwnedEvent(query.event_id, organizerId);
}

export async function streamRegistrationsCsv(res: Response, organizerId: string, query: ExportRegistrationQuery): Promise<void> {
  const where = registrationWhere(organizerId, query);
  if (!await writeChunk(res, csvRow([
    "registration_id", "event_id", "event_title", "attendee_id", "attendee_email", "attendee_name",
    "organization_name", "status", "registered_at", "cancelled_at", "registration_fee_minor", "currency",
    "attendance_present", "attendance_marked_at",
  ]))) return;

  let cursor: string | undefined;
  while (true) {
    const rows = await prisma.registration.findMany({
      where,
      orderBy: { id: "asc" },
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: BATCH_SIZE,
      select: {
        id: true, eventId: true, status: true, registeredAt: true, cancelledAt: true,
        attendeeId: true,
        event: { select: { title: true, registrationFeeMinor: true, currency: true } },
        attendee: { select: { email: true, profile: { select: { fullName: true, organizationName: true } } } },
        attendance: { select: { markedPresent: true, markedAt: true } },
      },
    });
    if (rows.length === 0) break;
    for (const row of rows) {
      if (!await writeChunk(res, csvRow([
        row.id, row.eventId, row.event.title, row.attendeeId, row.attendee.email, row.attendee.profile?.fullName,
        row.attendee.profile?.organizationName, row.status, row.registeredAt, row.cancelledAt,
        row.event.registrationFeeMinor, row.event.currency, row.attendance?.markedPresent ?? false, row.attendance?.markedAt,
      ]))) return;
    }
    cursor = rows[rows.length - 1]!.id;
  }
}

export async function streamAttendanceCsv(res: Response, organizerId: string, query: ExportRegistrationQuery): Promise<void> {
  const where: Prisma.AttendanceWhereInput = {
    registration: registrationWhere(organizerId, query),
  };
  if (!await writeChunk(res, csvRow([
    "attendance_id", "event_id", "event_title", "registration_id", "attendee_id", "attendee_email", "attendee_name",
    "organization_name", "registration_status", "marked_present", "marked_at", "marked_by_id",
  ]))) return;

  let cursor: string | undefined;
  while (true) {
    const rows = await prisma.attendance.findMany({
      where,
      orderBy: { id: "asc" },
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: BATCH_SIZE,
      select: {
        id: true, markedPresent: true, markedAt: true, markedById: true,
        registration: {
          select: {
            id: true, status: true, eventId: true,
            event: { select: { title: true } },
            attendeeId: true,
            attendee: { select: { email: true, profile: { select: { fullName: true, organizationName: true } } } },
          },
        },
      },
    });
    if (rows.length === 0) break;
    for (const row of rows) {
      if (!await writeChunk(res, csvRow([
        row.id, row.registration.eventId, row.registration.event.title, row.registration.id,
        row.registration.attendeeId, row.registration.attendee.email, row.registration.attendee.profile?.fullName,
        row.registration.attendee.profile?.organizationName, row.registration.status, row.markedPresent,
        row.markedAt, row.markedById,
      ]))) return;
    }
    cursor = rows[rows.length - 1]!.id;
  }
}

export async function streamEventsCsv(res: Response, organizerId: string, query: ExportEventsQuery): Promise<void> {
  const where: Prisma.EventWhereInput = { organizerId };
  if (query.event_id) where.id = query.event_id;
  if (query.status) where.status = query.status;
  if (query.search) {
    where.OR = [
      { title: { contains: query.search } },
      { shortDescription: { contains: query.search } },
      { description: { contains: query.search } },
      { category: { contains: query.search } },
    ];
  }
  if (query.from || query.to) {
    // Export dates use the same createdAt cohort as dashboard analytics.
    where.createdAt = {
      ...(query.from ? { gte: calendarStart(query.from) } : {}),
      ...(query.to ? { lt: calendarEndExclusive(query.to) } : {}),
    };
  }
  if (!await writeChunk(res, csvRow([
    "event_id", "title", "category", "event_type", "status", "visibility", "start_at", "end_at", "timezone",
    "capacity", "registration_fee_minor", "currency", "created_at", "updated_at",
  ]))) return;
  let cursor: string | undefined;
  while (true) {
    const rows = await prisma.event.findMany({
      where,
      orderBy: { id: "asc" },
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: BATCH_SIZE,
      select: {
        id: true, title: true, category: true, eventType: true, status: true, visibility: true,
        startAt: true, endAt: true, timezone: true, capacity: true, registrationFeeMinor: true, currency: true,
        createdAt: true, updatedAt: true,
      },
    });
    if (rows.length === 0) break;
    for (const row of rows) {
      if (!await writeChunk(res, csvRow([
        row.id, row.title, row.category, row.eventType, row.status, row.visibility, row.startAt, row.endAt,
        row.timezone, row.capacity, row.registrationFeeMinor, row.currency, row.createdAt, row.updatedAt,
      ]))) return;
    }
    cursor = rows[rows.length - 1]!.id;
  }
}
