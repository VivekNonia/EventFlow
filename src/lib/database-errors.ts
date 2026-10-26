import { ApiError } from "./api-client";

export function databaseError(error: unknown, fallback = "We could not complete that request.") {
  if (error instanceof ApiError) return new Error(error.message || fallback);
  if (error instanceof Error) return error;
  return new Error(fallback);
}
