import { Prisma, type PrismaClient, type Registration } from "@prisma/client";
import { prisma } from "../db.js";
import { conflict, forbidden, notFound } from "../errors.js";
import type { RegistrationListQuery } from "../schemas/events.js";
import { isRegistrationOpen, registrationPagination } from "./events.js";

type Db = PrismaClient | Prisma.TransactionClient;

function retryable(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2003", "P2034"].includes(error.code)) return true;
  if (error instanceof Error) return /database is locked|database is busy|SQLITE_BUSY|SQLITE_LOCKED/i.test(error.message);
  return false;
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function transactionWithRetry<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(work, { maxWait: 5_000, timeout: 10_000 });
    } catch (error) {
      lastError = error;
      if (!retryable(error) || attempt === 2) break;
      await delay(20 * (attempt + 1));
    }
  }
  throw lastError;
}

function registrationDbError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") throw conflict("You already have a registration for this event.");
    // SQLite trigger aborts can be surfaced by Prisma as P2003 with no
    // foreign-key metadata. Event and attendee existence are checked before
    // the write, so this is the trigger's capacity race losing the write.
    if (error.code === "P2003") throw conflict("This event is full or no longer available.");
    if (error.code === "P2025") throw notFound("Event or registration not found.");
    if (error.code === "P2010" && /Event is not currently eligible/i.test(error.message)) {
      throw conflict("This event is not currently open for registration.");
    }
    if (error.code === "P2010" && /Event capacity reached/i.test(error.message)) {
      throw conflict("This event is full.");
    }
  }
  if (error instanceof Error && /database is locked|database is busy|SQLITE_BUSY|SQLITE_LOCKED/i.test(error.message)) {
    throw conflict("The registration could not be completed while the event was being updated. Please retry.");
  }
  throw error;
}

type RegistrationWithAttendee = Registration & {
  attendee?: { id: string; email: string; profile: { fullName: string | null; organizationName: string | null } | null };
  attendance?: { id: string; markedPresent: boolean; markedAt: Date | null; updatedAt: Date } | null;
};

function registrationDto(registration: RegistrationWithAttendee, includeAttendee = false) {
  const result: Record<string, unknown> = {
    id: registration.id,
    event_id: registration.eventId,
    attendee_id: registration.attendeeId,
    status: registration.status,
    registered_at: registration.registeredAt.toISOString(),
    cancelled_at: registration.cancelledAt?.toISOString() ?? null,
    created_at: registration.createdAt.toISOString(),
    updated_at: registration.updatedAt.toISOString(),
  };
  if (includeAttendee && registration.attendee) {
    result.attendee = {
      id: registration.attendee.id,
      email: registration.attendee.email,
      full_name: registration.attendee.profile?.fullName ?? null,
      organization_name: registration.attendee.profile?.organizationName ?? null,
    };
  }
  if (includeAttendee) {
    result.attendance = registration.attendance ? {
      id: registration.attendance.id,
      registration_id: registration.id,
      marked_present: registration.attendance.markedPresent,
      marked_at: registration.attendance.markedAt?.toISOString() ?? null,
      updated_at: registration.attendance.updatedAt.toISOString(),
    } : null;
  }
  return result;
}

async function eventForAttendee(db: Db, eventId: string) {
  const event = await db.event.findUnique({ where: { id: eventId } });
  if (!event) throw notFound("Event not found.");
  if (event.status !== "published" || event.visibility !== "public") throw notFound("Event not found.");
  return event;
}

export async function createOrReactivateRegistration(eventId: string, attendeeId: string) {
  let registration: Registration;
  let reactivated = false;
  try {
    registration = await transactionWithRetry(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) throw notFound("Event not found.");
      if (!isRegistrationOpen(event)) throw conflict("This event is not currently open for registration.");
      const existing = await tx.registration.findUnique({ where: { eventId_attendeeId: { eventId, attendeeId } } });
      if (existing?.status === "registered") throw conflict("You already have a registration for this event.");
      const activeCount = await tx.registration.count({ where: { eventId, status: "registered" } });
      if (activeCount >= event.capacity && !existing) throw conflict("This event is full.");
      if (activeCount >= event.capacity && existing?.status === "cancelled") throw conflict("This event is full.");
      const now = new Date();
      if (existing) {
        reactivated = true;
        const restored = await tx.registration.update({
          where: { id: existing.id },
          data: { status: "registered", cancelledAt: null, registeredAt: now },
        });
        await tx.activityLog.create({ data: { actorId: attendeeId, eventId, actionType: "registration.reactivated", metadata: "{}" } });
        return restored;
      }
      const created = await tx.registration.create({ data: { eventId, attendeeId, status: "registered", registeredAt: now } });
      await tx.activityLog.create({ data: { actorId: attendeeId, eventId, actionType: "registration.created", metadata: "{}" } });
      return created;
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AppError") throw error;
    registrationDbError(error);
  }
  return { registration: registrationDto(registration), reactivated };
}

export async function getMyRegistration(eventId: string, attendeeId: string) {
  const event = await eventForAttendee(prisma, eventId);
  const registration = await prisma.registration.findUnique({ where: { eventId_attendeeId: { eventId, attendeeId } } });
  if (!registration) throw notFound("Registration not found.");
  const result = registrationDto(registration) as Record<string, unknown>;
  if (registration.status === "registered") result.meeting_url = event.meetingUrl;
  return { registration: result };
}

export async function cancelMyRegistration(eventId: string, attendeeId: string) {
  let registration: Registration;
  try {
    registration = await transactionWithRetry(async (tx) => {
      const event = await eventForAttendee(tx, eventId);
      const existing = await tx.registration.findUnique({ where: { eventId_attendeeId: { eventId, attendeeId } } });
      if (!existing || existing.status !== "registered") throw notFound("Registration not found.");
      const cancelled = await tx.registration.update({
        where: { id: existing.id },
        data: { status: "cancelled", cancelledAt: new Date() },
      });
      await tx.attendance.deleteMany({ where: { registrationId: existing.id } });
      await tx.activityLog.create({ data: { actorId: attendeeId, eventId: event.id, actionType: "registration.cancelled", metadata: "{}" } });
      return cancelled;
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AppError") throw error;
    registrationDbError(error);
  }
  return { registration: registrationDto(registration) };
}

async function ensureOrganizer(eventId: string, organizerId: string) {
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) throw notFound("Event not found.");
  if (event.organizerId !== organizerId) throw forbidden("Only the event organizer can access registrations.");
  return event;
}

export async function listEventRegistrations(eventId: string, organizerId: string, query: RegistrationListQuery) {
  await ensureOrganizer(eventId, organizerId);
  const where: Prisma.RegistrationWhereInput = { eventId };
  if (query.status) where.status = query.status;
  if (query.search) {
    where.attendee = {
      OR: [
        { email: { contains: query.search } },
        { profile: { fullName: { contains: query.search } } },
        { profile: { organizationName: { contains: query.search } } },
      ],
    };
  }
  const skip = (query.page - 1) * query.page_size;
  const [registrations, total, registeredCount, cancelledCount, presentCount] = await Promise.all([
    prisma.registration.findMany({
      where,
      orderBy: { registeredAt: "desc" },
      skip,
      take: query.page_size,
      include: {
        attendee: { select: { id: true, email: true, profile: { select: { fullName: true, organizationName: true } } } },
        attendance: { select: { id: true, markedPresent: true, markedAt: true, updatedAt: true } },
      },
    }),
    prisma.registration.count({ where }),
    prisma.registration.count({ where: { eventId, status: "registered" } }),
    prisma.registration.count({ where: { eventId, status: "cancelled" } }),
    prisma.attendance.count({ where: { markedPresent: true, registration: { eventId } } }),
  ]);
  return {
    registrations: registrations.map((registration) => registrationDto(registration, true)),
    pagination: registrationPagination(query.page, query.page_size, total),
    counts: { registered: registeredCount, cancelled: cancelledCount, present: presentCount },
  };
}

export async function cancelOrganizerRegistration(eventId: string, registrationId: string, organizerId: string) {
  let registration: Registration;
  try {
    registration = await transactionWithRetry(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId }, select: { id: true, organizerId: true } });
      if (!event) throw notFound("Event not found.");
      if (event.organizerId !== organizerId) throw forbidden("Only the event organizer can cancel registrations.");
      const existing = await tx.registration.findUnique({ where: { id: registrationId } });
      if (!existing || existing.eventId !== eventId) throw notFound("Registration not found.");
      if (existing.status !== "registered") throw conflict("This registration is already cancelled.");
      const cancelled = await tx.registration.update({
        where: { id: existing.id },
        data: { status: "cancelled", cancelledAt: new Date() },
      });
      await tx.attendance.deleteMany({ where: { registrationId: existing.id } });
      await tx.activityLog.create({
        data: {
          actorId: organizerId,
          eventId,
          actionType: "registration.cancelled_by_organizer",
          metadata: JSON.stringify({ registration_id: registrationId }),
        },
      });
      return cancelled;
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AppError") throw error;
    registrationDbError(error);
  }
  return { registration: registrationDto(registration) };
}
