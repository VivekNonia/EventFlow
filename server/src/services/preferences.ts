import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";
import type { PreferencesPatch } from "../schemas/preferences.js";

type Db = PrismaClient | Prisma.TransactionClient;
type NotificationPreferences = {
  registration_activity?: boolean;
  event_reminders?: boolean;
  weekly_summary?: boolean;
};

function parseNotifications(value: string): NotificationPreferences {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as NotificationPreferences;
  } catch {
    return {};
  }
}

export function toPreferencesResponse(preferences: {
  id: string;
  userId: string;
  theme: string;
  timezone: string;
  notificationPreferences: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: preferences.id,
    user_id: preferences.userId,
    theme: preferences.theme,
    timezone: preferences.timezone,
    notification_preferences: parseNotifications(preferences.notificationPreferences),
    created_at: preferences.createdAt,
    updated_at: preferences.updatedAt,
  };
}

export async function ensurePreferences(db: Db, userId: string) {
  return db.userPreferences.upsert({ where: { userId }, create: { userId }, update: {} });
}

export async function getPreferences(userId: string) {
  const preferences = await prisma.userPreferences.findUnique({ where: { userId } });
  if (!preferences) throw new AppError(404, "PREFERENCES_NOT_FOUND", "Your preferences are not available yet. Update a preference to repair them.");
  return toPreferencesResponse(preferences);
}

export async function updatePreferences(userId: string, input: PreferencesPatch) {
  const preferences = await prisma.$transaction(async (tx) => {
    const current = await ensurePreferences(tx, userId);
    const currentNotifications = parseNotifications(current.notificationPreferences);
    const mergedNotifications = input.notification_preferences
      ? { ...currentNotifications, ...input.notification_preferences }
      : currentNotifications;
    const data: Prisma.UserPreferencesUpdateInput = {
      notificationPreferences: JSON.stringify(mergedNotifications),
    };
    if (input.theme !== undefined) data.theme = input.theme;
    if (input.timezone !== undefined) data.timezone = input.timezone;
    const updated = await tx.userPreferences.update({ where: { id: current.id }, data });
    await tx.activityLog.create({ data: { actorId: userId, actionType: "preferences.updated", metadata: "{}" } });
    return updated;
  });
  return toPreferencesResponse(preferences);
}
