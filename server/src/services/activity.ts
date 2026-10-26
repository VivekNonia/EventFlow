import { prisma } from "../db.js";
import { registrationPagination } from "./events.js";

export async function listActivity(userId: string, page: number, pageSize: number) {
  const where = {
    OR: [
      { actorId: userId },
      { event: { organizerId: userId } },
    ],
  };
  const skip = (page - 1) * pageSize;
  const [logs, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
      include: {
        actor: { select: { id: true, email: true, profile: { select: { fullName: true, organizationName: true } } } },
        event: { select: { id: true, title: true, status: true, visibility: true } },
      },
    }),
    prisma.activityLog.count({ where }),
  ]);
  return {
    activity: logs.map((log) => ({
      id: log.id,
      action_type: log.actionType,
      metadata: parseMetadata(log.metadata),
      created_at: log.createdAt.toISOString(),
      actor: log.actor ? {
        id: log.actor.id,
        email: log.actor.email,
        full_name: log.actor.profile?.fullName ?? null,
        organization_name: log.actor.profile?.organizationName ?? null,
      } : null,
      event: log.event ? {
        id: log.event.id,
        title: log.event.title,
        status: log.event.status,
        visibility: log.event.visibility,
      } : null,
    })),
    pagination: registrationPagination(page, pageSize, total),
  };
}

function parseMetadata(metadata: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(metadata);
    if (typeof value === "object" && value !== null && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch {
    // Existing records are expected to be valid JSON; keep a safe DTO if a
    // legacy row predates the database guard.
  }
  return {};
}
