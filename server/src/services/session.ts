import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "eventflow_session";
export const CSRF_COOKIE = "eventflow_csrf";
export const OPAQUE_TOKEN_LENGTH = 43;

export function createOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashOpaqueToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isOpaqueToken(value: unknown): value is string {
  return typeof value === "string" && value.length === OPAQUE_TOKEN_LENGTH && /^[A-Za-z0-9_-]+$/.test(value);
}

export function timingSafeEqualText(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return timingSafeEqual(leftBuffer, rightBuffer);
}
