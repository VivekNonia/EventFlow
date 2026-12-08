import type { RequestHandler } from "express";
import { getConfig } from "../config.js";
import { AppError } from "../errors.js";

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const ACCEPTED_FETCH_SITES = new Set(["same-origin", "same-site", "none"]);

function hasNonEmptyBody(req: Parameters<RequestHandler>[0]): boolean {
  const contentLength = req.headers["content-length"];
  if (typeof contentLength === "string") {
    const parsed = Number(contentLength);
    if (Number.isFinite(parsed)) return parsed > 0;
  }
  return req.headers["transfer-encoding"] !== undefined;
}

function isCsrfBootstrap(req: Parameters<RequestHandler>[0]): boolean {
  return req.method === "GET" && req.originalUrl.split("?", 1)[0] === "/api/csrf";
}

export const requestSecurity: RequestHandler = (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  const unsafe = UNSAFE_METHODS.has(req.method.toUpperCase());
  if (!unsafe && !isCsrfBootstrap(req)) {
    next();
    return;
  }

  const config = getConfig();
  const origin = req.get("origin");
  if (origin && !config.allowedOrigins.includes(origin)) {
    next(new AppError(403, "ORIGIN_NOT_ALLOWED", "The request origin is not allowed."));
    return;
  }

  const fetchSite = req.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite && !ACCEPTED_FETCH_SITES.has(fetchSite)) {
    next(new AppError(403, "ORIGIN_NOT_ALLOWED", "Cross-site requests are not allowed."));
    return;
  }

  const isEventCoverUpload = req.method === "POST"
    && req.originalUrl.split("?", 1)[0] === "/api/uploads/event-cover"
    && Boolean(req.is(["image/jpeg", "image/png", "image/webp"]));
  if (unsafe && hasNonEmptyBody(req) && !req.is("application/json") && !isEventCoverUpload) {
    next(new AppError(415, "JSON_REQUIRED", "State-changing requests must use application/json or a supported event-cover image type."));
    return;
  }
  next();
};
