import type { ApiErrorPayload, CsrfResponse } from "../types/api";

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
export const API_BASE_URL = (configuredBaseUrl || "/api").replace(/\/+$/, "");
const CSRF_PATH = "/csrf";
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export type ApiRequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  skipCsrf?: boolean;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly details: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let csrfToken: string | null = null;

function getUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${API_BASE_URL}/${path.replace(/^\/+/, "")}`;
}

async function readResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return { error: { message: "The server returned an invalid response." } } satisfies ApiErrorPayload;
    }
  }
  return text;
}

function getErrorPayload(body: unknown): ApiErrorPayload["error"] {
  if (!body || typeof body !== "object" || !("error" in body)) return undefined;
  const error = (body as ApiErrorPayload).error;
  return error && typeof error === "object" ? error : undefined;
}

function toApiError(response: Response, body: unknown): ApiError {
  const error = getErrorPayload(body);
  const message = error?.message || (typeof body === "string" ? body : "The request could not be completed.");
  return new ApiError(message, response.status, error?.code, error?.details);
}

async function requestCsrf(): Promise<string> {
  const response = await fetch(getUrl(CSRF_PATH), {
    method: "GET",
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  const body = await readResponseBody(response);
  if (!response.ok) throw toApiError(response, body);
  if (!body || typeof body !== "object" || !("csrfToken" in body) || typeof body.csrfToken !== "string") {
    throw new ApiError("The server did not provide a CSRF token.", response.status);
  }
  csrfToken = (body as CsrfResponse).csrfToken;
  return csrfToken;
}

async function send<T>(path: string, options: ApiRequestOptions, retrying = false): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const needsCsrf = MUTATING_METHODS.has(method) && !options.skipCsrf;
  if (needsCsrf && !csrfToken) await requestCsrf();
  const { skipCsrf: _skipCsrf, body: requestBody, ...requestInit } = options;

  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  const isBlobBody = typeof Blob !== "undefined" && requestBody instanceof Blob;
  if (options.body !== undefined && !isBlobBody) headers.set("Content-Type", "application/json");
  if (needsCsrf && csrfToken) headers.set("X-CSRF-Token", csrfToken);

  const response = await fetch(getUrl(path), {
    ...requestInit,
    method,
    headers,
    credentials: "include",
    body: requestBody === undefined ? undefined : isBlobBody ? requestBody : JSON.stringify(requestBody),
  });
  const body = await readResponseBody(response);
  if (!response.ok) {
    const error = toApiError(response, body);
    if (!retrying && error.status === 403 && error.code === "CSRF_INVALID") {
      csrfToken = null;
      await requestCsrf();
      return send<T>(path, options, true);
    }
    throw error;
  }
  return body as T;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  return send<T>(path, options);
}

export const apiClient = {
  request: apiRequest,
  get: <T>(path: string, options: Omit<ApiRequestOptions, "method" | "body"> = {}) => apiRequest<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options: Omit<ApiRequestOptions, "method" | "body"> = {}) => apiRequest<T>(path, { ...options, method: "POST", body }),
  patch: <T>(path: string, body: unknown, options: Omit<ApiRequestOptions, "method" | "body"> = {}) => apiRequest<T>(path, { ...options, method: "PATCH", body }),
  delete: <T>(path: string, options: Omit<ApiRequestOptions, "method" | "body"> = {}) => apiRequest<T>(path, { ...options, method: "DELETE" }),
};

export const api = apiClient;
