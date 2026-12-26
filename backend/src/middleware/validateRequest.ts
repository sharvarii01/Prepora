import type { NextFunction, Request, Response } from "express";
import { z, type ZodSchema } from "zod";
import { ApiError } from "../utils/ApiError";

export interface RequestValidationSchema {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

export interface ValidationIssue {
  location: "body" | "query" | "params";
  path: string;
  message: string;
}

function formatZodIssues(
  location: ValidationIssue["location"],
  error: z.ZodError
): ValidationIssue[] {
  return error.issues.map((issue) => ({
    location,
    path: issue.path.join("."),
    message: issue.message,
  }));
}

/**
 * Validates incoming request body, query, and params against Zod schemas.
 * Returns a structured 422 VALIDATION_ERROR if any constraint fails.
 */
export function validateRequest(schemas: RequestValidationSchema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const issues: ValidationIssue[] = [];

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        issues.push(...formatZodIssues("body", result.error));
      } else {
        req.body = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        issues.push(...formatZodIssues("query", result.error));
      } else {
        req.query = result.data as Request["query"];
      }
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        issues.push(...formatZodIssues("params", result.error));
      } else {
        req.params = result.data as Request["params"];
      }
    }

    if (issues.length > 0) {
      next(ApiError.unprocessable("Request validation failed", issues));
      return;
    }

    next();
  };
}
