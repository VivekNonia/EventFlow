import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";
import type { ProfilePatch } from "../schemas/profile.js";

type Db = PrismaClient | Prisma.TransactionClient;

export function toProfileResponse(profile: {
  id: string;
  userId: string;
  fullName: string | null;
  organizationName: string | null;
  avatarUrl: string | null;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: profile.id,
    user_id: profile.userId,
    full_name: profile.fullName,
    organization_name: profile.organizationName,
    avatar_url: profile.avatarUrl,
    timezone: profile.timezone,
    created_at: profile.createdAt,
    updated_at: profile.updatedAt,
  };
}

export async function ensureProfile(db: Db, userId: string) {
  return db.profile.upsert({ where: { userId }, create: { userId }, update: {} });
}

export async function getProfile(userId: string) {
  const profile = await prisma.profile.findUnique({ where: { userId } });
  if (!profile) throw new AppError(404, "PROFILE_NOT_FOUND", "Your profile is not available yet. Update a profile field to repair it.");
  return toProfileResponse(profile);
}

export async function updateProfile(userId: string, input: ProfilePatch) {
  const data: Prisma.ProfileUpdateInput = {};
  if (input.full_name !== undefined) data.fullName = input.full_name;
  if (input.organization_name !== undefined) data.organizationName = input.organization_name;
  if (input.avatar_url !== undefined) data.avatarUrl = input.avatar_url;
  if (input.timezone !== undefined) data.timezone = input.timezone;

  const profile = await prisma.$transaction(async (tx) => {
    const current = await ensureProfile(tx, userId);
    const updated = await tx.profile.update({ where: { id: current.id }, data });
    await tx.activityLog.create({ data: { actorId: userId, actionType: "profile.updated", metadata: "{}" } });
    return updated;
  });
  return toProfileResponse(profile);
}
