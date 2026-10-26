import type { Request, RequestHandler, Response } from "express";
import { prisma } from "../db.js";
import { unauthorized } from "../errors.js";
import { hashOpaqueToken, isOpaqueToken, SESSION_COOKIE } from "../services/session.js";
import { clearSessionCookies } from "../services/cookies.js";

export type AuthContext = {
  userId: string;
  sessionId: string;
  csrfTokenHash: string;
  user: {
    id: string;
    email: string;
    createdAt: Date;
    updatedAt: Date;
  };
};

async function loadAuth(req: Request, res: Response): Promise<AuthContext | undefined> {
  const rawToken = req.cookies?.[SESSION_COOKIE] as string | undefined;
  if (!rawToken) return undefined;
  if (!isOpaqueToken(rawToken)) {
    clearSessionCookies(res);
    return undefined;
  }

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashOpaqueToken(rawToken) },
    include: { user: true },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    clearSessionCookies(res);
    return undefined;
  }

  return {
    userId: session.userId,
    sessionId: session.id,
    csrfTokenHash: session.csrfTokenHash,
    user: {
      id: session.user.id,
      email: session.user.email,
      createdAt: session.user.createdAt,
      updatedAt: session.user.updatedAt,
    },
  };
}

export const optionalAuth: RequestHandler = async (req, res, next) => {
  try {
    req.auth = await loadAuth(req, res);
    next();
  } catch (error) {
    next(error);
  }
};

export const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    req.auth = await loadAuth(req, res);
    if (!req.auth) {
      next(unauthorized());
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
};
