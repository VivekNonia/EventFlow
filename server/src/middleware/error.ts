import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors.js";

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new AppError(404, "NOT_FOUND", "The requested resource was not found."));
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (res.headersSent || res.destroyed) {
    res.destroy(error);
    return;
  }
  const errorType = typeof error === "object" && error !== null && "type" in error && typeof error.type === "string" ? error.type : undefined;
  const errorStatus = typeof error === "object" && error !== null && "status" in error && typeof error.status === "number" ? error.status : undefined;
  if (errorType === "entity.too.large" || errorStatus === 413) {
    res.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE", message: "The request body is too large." } });
    return;
  }
  if (errorType === "entity.parse.failed" || (error instanceof SyntaxError && errorStatus === 400)) {
    res.status(400).json({ error: { code: "INVALID_JSON", message: "The request body must contain valid JSON." } });
    return;
  }
  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed.",
        details: error.issues.map((issue) => ({ path: issue.path, message: issue.message })),
      },
    });
    return;
  }

  const appError = error instanceof AppError ? error : undefined;
  const statusCode = appError?.statusCode ?? errorStatus ?? 500;
  const body: { error: { code: string; message: string; details?: unknown } } = {
    error: {
      code: appError?.code ?? (statusCode === 400 ? "VALIDATION_ERROR" : "INTERNAL_ERROR"),
      message: appError?.message ?? (statusCode === 400 ? "Request validation failed." : "An unexpected server error occurred."),
    },
  };
  if (appError?.details !== undefined) body.error.details = appError.details;

  // Deliberately do not expose the original error, request body, or stack.
  res.status(statusCode).json(body);
};
