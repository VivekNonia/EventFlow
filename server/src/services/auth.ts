import argon2 from "argon2";
import { Prisma, type PrismaClient, type User } from "@prisma/client";
import { getConfig } from "../config.js";
import { prisma } from "../db.js";
import { conflict, unauthorized } from "../errors.js";
import type { ChangePasswordInput, LoginInput, RegisterInput } from "../schemas/auth.js";
import { createOpaqueToken, hashOpaqueToken } from "./session.js";

type Db = PrismaClient | Prisma.TransactionClient;
type PriorSession = { id: string; userId: string };

export type PublicUser = Pick<User, "id" | "email" | "createdAt" | "updatedAt">;

export type CreatedSession = {
  token: string;
  csrfToken: string;
  expiresAt: Date;
  sessionId: string;
};

let dummyPasswordHash: Promise<string> | undefined;

function getDummyPasswordHash(): Promise<string> {
  dummyPasswordHash ??= argon2.hash(createOpaqueToken(), { type: argon2.argon2id });
  return dummyPasswordHash;
}

export function toPublicUser(user: User): PublicUser {
  return { id: user.id, email: user.email, createdAt: user.createdAt, updatedAt: user.updatedAt };
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  try {
    return await argon2.verify(passwordHash, password);
  } catch {
    return false;
  }
}

export async function createSession(db: Db, userId: string): Promise<CreatedSession> {
  const token = createOpaqueToken();
  const csrfToken = createOpaqueToken();
  const expiresAt = new Date(Date.now() + getConfig().sessionTtlHours * 60 * 60 * 1000);
  const session = await db.session.create({
    data: {
      userId,
      tokenHash: hashOpaqueToken(token),
      csrfTokenHash: hashOpaqueToken(csrfToken),
      expiresAt,
    },
  });
  return { token, csrfToken, expiresAt, sessionId: session.id };
}

export async function registerUser(input: RegisterInput): Promise<{ user: PublicUser; session: CreatedSession }> {
  const passwordHash = await hashPassword(input.password);
  try {
    const result = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          profile: {
            create: {
              fullName: input.full_name,
              organizationName: input.organization_name,
            },
          },
          preferences: { create: {} },
        },
      });
      await tx.activityLog.create({
        data: { actorId: created.id, actionType: "auth.register", metadata: "{}" },
      });
      return {
        user: toPublicUser(created),
        session: await createSession(tx, created.id),
      };
    });
    return result;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw conflict("An account with that email already exists.");
    }
    throw error;
  }
}

export async function loginUser(input: LoginInput, priorSession?: PriorSession): Promise<{ user: PublicUser; session: CreatedSession }> {
  const candidate = await prisma.user.findUnique({ where: { email: input.email } });
  const passwordHash = candidate?.passwordHash ?? await getDummyPasswordHash();
  if (!(await verifyPassword(input.password, passwordHash)) || !candidate) {
    throw unauthorized("The email or password is incorrect.");
  }

  return prisma.$transaction(async (tx) => {
    // Re-read the password hash inside the write transaction. A concurrent
    // password change invalidates this login before a new session is issued.
    const user = await tx.user.findUnique({ where: { id: candidate.id } });
    if (!user || user.passwordHash !== candidate.passwordHash) {
      throw unauthorized("The email or password is incorrect.");
    }
    if (priorSession && priorSession.userId === user.id) {
      await tx.session.updateMany({
        where: { id: priorSession.id, userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    const session = await createSession(tx, user.id);
    await tx.activityLog.create({ data: { actorId: user.id, actionType: "auth.login", metadata: "{}" } });
    return { user: toPublicUser(user), session };
  });
}

export async function changePassword(userId: string, sessionId: string, input: ChangePasswordInput): Promise<{ user: PublicUser; session: CreatedSession }> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const currentHash = user?.passwordHash ?? await getDummyPasswordHash();
  if (!user || !(await verifyPassword(input.current_password, currentHash))) {
    throw unauthorized("The current password is incorrect.");
  }
  const passwordHash = await hashPassword(input.new_password);
  return prisma.$transaction(async (tx) => {
    const changed = await tx.user.updateMany({
      where: { id: userId, passwordHash: user.passwordHash },
      data: { passwordHash },
    });
    if (changed.count !== 1) throw unauthorized("The current password is incorrect.");
    await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.activityLog.create({
      data: { actorId: userId, actionType: "auth.password_changed", metadata: JSON.stringify({ session_id: sessionId }) },
    });
    const updatedUser = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    return { user: toPublicUser(updatedUser), session: await createSession(tx, userId) };
  });
}

export async function revokeSession(sessionId: string, userId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const revoked = await tx.session.updateMany({ where: { id: sessionId, userId, revokedAt: null }, data: { revokedAt: new Date() } });
    if (revoked.count === 1) {
      await tx.activityLog.create({ data: { actorId: userId, actionType: "auth.logout", metadata: "{}" } });
    }
  });
}
