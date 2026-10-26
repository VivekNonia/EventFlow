import { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { conflict, forbidden, notFound } from "../errors.js";
import type { AttendanceInput } from "../schemas/events.js";

function attendanceDto(attendance: {
  id: string;
  registrationId: string;
  markedPresent: boolean;
  markedAt: Date | null;
  updatedAt: Date;
  registration: {
    attendee: { id: string; email: string; profile: { fullName: string | null; organizationName: string | null } | null };
  };
}) {
  return {
    id: attendance.id,
    registration_id: attendance.registrationId,
    marked_present: attendance.markedPresent,
    marked_at: attendance.markedAt?.toISOString() ?? null,
    updated_at: attendance.updatedAt.toISOString(),
    attendee: {
      id: attendance.registration.attendee.id,
      email: attendance.registration.attendee.email,
      full_name: attendance.registration.attendee.profile?.fullName ?? null,
      organization_name: attendance.registration.attendee.profile?.organizationName ?? null,
    },
  };
}

async function ownedRegistration(eventId: string, registrationId: string, organizerId: string) {
  const registration = await prisma.registration.findUnique({
    where: { id: registrationId },
    include: { event: true, attendee: { select: { id: true, email: true, profile: { select: { fullName: true, organizationName: true } } } } },
  });
  if (!registration || registration.eventId !== eventId) throw notFound("Registration not found.");
  if (registration.event.organizerId !== organizerId) throw forbidden("Only the event organizer can manage attendance.");
  if (registration.status !== "registered") throw conflict("Attendance can only be changed for an active registration.");
  return registration;
}

async function loadAttendance(eventId: string, registrationId: string) {
  const attendance = await prisma.attendance.findUnique({
    where: { registrationId },
    include: { registration: { include: { attendee: { select: { id: true, email: true, profile: { select: { fullName: true, organizationName: true } } } } } } },
  });
  if (!attendance || attendance.registration.eventId !== eventId) throw notFound("Attendance record not found.");
  return attendance;
}

export async function markAttendance(eventId: string, registrationId: string, organizerId: string, input: AttendanceInput) {
  await ownedRegistration(eventId, registrationId, organizerId);
  try {
    const attendance = await prisma.$transaction(async (tx) => {
      const markedPresent = input.marked_present;
      const result = await tx.attendance.upsert({
        where: { registrationId },
        create: { registrationId, markedPresent, markedAt: markedPresent ? new Date() : null, markedById: markedPresent ? organizerId : null },
        update: { markedPresent, markedAt: markedPresent ? new Date() : null, markedById: markedPresent ? organizerId : null },
        include: { registration: { include: { attendee: { select: { id: true, email: true, profile: { select: { fullName: true, organizationName: true } } } } } } },
      });
      await tx.activityLog.create({ data: { actorId: organizerId, eventId, actionType: markedPresent ? "attendance.marked" : "attendance.unmarked", metadata: JSON.stringify({ registration_id: registrationId }) } });
      return result;
    });
    return { attendance: attendanceDto(attendance) };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") throw notFound("Registration not found.");
    throw error;
  }
}

export async function updateAttendance(eventId: string, registrationId: string, organizerId: string, input: AttendanceInput) {
  await ownedRegistration(eventId, registrationId, organizerId);
  const current = await loadAttendance(eventId, registrationId);
  return markAttendance(eventId, registrationId, organizerId, input);
}

export async function deleteAttendance(eventId: string, registrationId: string, organizerId: string): Promise<void> {
  await ownedRegistration(eventId, registrationId, organizerId);
  await loadAttendance(eventId, registrationId);
  await prisma.$transaction(async (tx) => {
    await tx.attendance.delete({ where: { registrationId } });
    await tx.activityLog.create({ data: { actorId: organizerId, eventId, actionType: "attendance.deleted", metadata: JSON.stringify({ registration_id: registrationId }) } });
  });
}
