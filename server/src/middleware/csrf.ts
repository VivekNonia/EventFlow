import type { Request, RequestHandler, Response } from "express";
import { prisma } from "../db.js";
import { AppError } from "../errors.js";
import { hashOpaqueToken, CSRF_COOKIE, createOpaqueToken, isOpaqueToken, timingSafeEqualText } from "../services/session.js";
import { setCsrfCookie } from "../services/cookies.js";

export async function issueCsrfToken(req: Request, res: Response): Promise<void> {
  const currentCookie = req.cookies?.[CSRF_COOKIE] as string | undefined;
  let token = isOpaqueToken(currentCookie) ? currentCookie : undefined;
  if (req.auth && (!token || !timingSafeEqualText(hashOpaqueToken(token), req.auth.csrfTokenHash))) {
    token = createOpaqueToken();
    await prisma.session.update({
      where: { id: req.auth.sessionId },
      data: { csrfTokenHash: hashOpaqueToken(token) },
    });
  }
  if (!token) token = createOpaqueToken();
  setCsrfCookie(res, token);
  res.json({ csrfToken: token });
}

export const requireCsrf: RequestHandler = (req, _res, next) => {
  const cookieToken = req.cookies?.[CSRF_COOKIE] as string | undefined;
  const headerValue = req.get("x-csrf-token");
  const cookieAndHeaderMatch = isOpaqueToken(cookieToken) && isOpaqueToken(headerValue) && timingSafeEqualText(cookieToken, headerValue);
  const sessionMatch = req.auth && isOpaqueToken(cookieToken) && timingSafeEqualText(hashOpaqueToken(cookieToken), req.auth.csrfTokenHash);
  if (!cookieAndHeaderMatch || (req.auth ? !sessionMatch : false)) {
    next(new AppError(403, "CSRF_INVALID", "A valid CSRF token is required."));
    return;
  }
  next();
};
