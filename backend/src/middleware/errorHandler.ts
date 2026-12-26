import type { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { env } from "../config/env";
import type { ApiErrorPayload } from "../types";
import { ApiError } from "../utils/ApiError";

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let statusCode = 500;
  let code = "INTERNAL_ERROR";
  let message = "An unexpected internal server error occurred";
  let details: unknown;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 422;
    code = "VALIDATION_ERROR";
    message = "Validation failed";
    details = err.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    code = "INVALID_IDENTIFIER";
    message = `Invalid value for field '${err.path}'`;
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 422;
    code = "DATABASE_VALIDATION_ERROR";
    message = "Database schema validation failed";
    details = Object.values(err.errors).map((e) => ({
      path: e.path,
      message: e.message,
    }));
  } else if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === 11000
  ) {
    statusCode = 409;
    code = "DUPLICATE_RESOURCE";
    message = "A record with the provided unique value already exists";
  } else if (err instanceof SyntaxError && "body" in err) {
    statusCode = 400;
    code = "INVALID_JSON";
    message = "Malformed JSON request payload";
  } else if (err instanceof Error) {
    message = env.isProduction ? message : err.message;
  }

  if (statusCode >= 500) {
    console.error(`[ERROR] [${req.requestId ?? "-"}] ${req.method} ${req.originalUrl}:`, err);
  }

  const payload: ApiErrorPayload = {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
    ...(req.requestId ? { requestId: req.requestId } : {}),
    timestamp: new Date().toISOString(),
  };

  res.status(statusCode).json(payload);
};
