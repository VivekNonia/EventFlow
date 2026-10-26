import { apiClient, ApiError } from "../lib/api-client";
import type { ApiSession, ApiUser, AuthResponse } from "../types/api";

export type AuthData = { session: ApiSession; user: ApiUser };

export class AuthServiceError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = "AuthServiceError";
  }
}

export function friendlyAuthError(error: unknown, fallback = "Something went wrong. Please try again.") {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (message.includes("email or password") || message.includes("current password")) return error instanceof Error ? error.message : fallback;
  if (message.includes("already exists") || message.includes("already registered")) return "An account with this email already exists. Try signing in instead.";
  if (message.includes("validation") || message.includes("password")) return error instanceof Error ? error.message : "Choose a stronger password and try again.";
  if (message.includes("fetch") || message.includes("network") || message.includes("failed to fetch")) return "We could not reach the EVENTFLOW backend. Check your connection and try again.";
  return error instanceof ApiError && error.message ? error.message : fallback;
}

function wrap(error: unknown, fallback: string): AuthServiceError {
  return new AuthServiceError(friendlyAuthError(error, fallback), error);
}

export async function signInWithPassword(email: string, password: string): Promise<AuthData> {
  try {
    return await apiClient.post<AuthResponse>("/auth/login", { email, password });
  } catch (error) {
    throw wrap(error, "We could not sign you in.");
  }
}

export async function signUpWithPassword(email: string, password: string, fullName: string): Promise<AuthData> {
  try {
    return await apiClient.post<AuthResponse>("/auth/register", { email, password, full_name: fullName });
  } catch (error) {
    throw wrap(error, "We could not create your account.");
  }
}

export async function requestPasswordReset(_email: string): Promise<void> {
  throw new AuthServiceError("Password reset emails are not available in Phase B. Sign in and change your password from Settings.");
}

export async function updatePassword(currentPassword: string, newPassword: string): Promise<AuthData> {
  try {
    return await apiClient.post<AuthResponse>("/auth/change-password", {
      current_password: currentPassword,
      new_password: newPassword,
    });
  } catch (error) {
    throw wrap(error, "We could not update your password.");
  }
}

export async function signOut(): Promise<void> {
  try {
    await apiClient.post<{ ok: true }>("/auth/logout");
  } catch (error) {
    throw wrap(error, "We could not sign you out.");
  }
}
