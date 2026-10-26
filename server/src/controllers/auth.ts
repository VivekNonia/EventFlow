import type { Request, Response } from "express";
import { changePassword as changePasswordService, loginUser, registerUser, revokeSession } from "../services/auth.js";
import { clearSessionCookies, setCsrfCookie, setSessionCookie } from "../services/cookies.js";
import type { ChangePasswordInput, LoginInput, RegisterInput } from "../schemas/auth.js";

export async function register(req: Request, res: Response): Promise<void> {
  const result = await registerUser(req.body as RegisterInput);
  setSessionCookie(res, result.session.token, result.session.expiresAt);
  setCsrfCookie(res, result.session.csrfToken);
  res.status(201).json({ user: result.user, session: { expires_at: result.session.expiresAt } });
}

export async function login(req: Request, res: Response): Promise<void> {
  const priorSession = req.auth ? { id: req.auth.sessionId, userId: req.auth.userId } : undefined;
  const result = await loginUser(req.body as LoginInput, priorSession);
  setSessionCookie(res, result.session.token, result.session.expiresAt);
  setCsrfCookie(res, result.session.csrfToken);
  res.json({ user: result.user, session: { expires_at: result.session.expiresAt } });
}

export function session(req: Request, res: Response): void {
  res.json({ user: req.auth?.user ?? null, authenticated: Boolean(req.auth) });
}

export async function logout(req: Request, res: Response): Promise<void> {
  await revokeSession(req.auth!.sessionId, req.auth!.userId);
  clearSessionCookies(res);
  res.json({ ok: true });
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  const result = await changePasswordService(req.auth!.userId, req.auth!.sessionId, req.body as ChangePasswordInput);
  setSessionCookie(res, result.session.token, result.session.expiresAt);
  setCsrfCookie(res, result.session.csrfToken);
  res.json({ user: result.user, session: { expires_at: result.session.expiresAt } });
}
