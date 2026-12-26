import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import morgan from "morgan";
import { env } from "../config/env";

declare module "express-serve-static-core" {
  interface Request {
    requestId?: string;
  }
}

export function attachRequestId(req: Request, res: Response, next: NextFunction): void {
  const incomingId = req.header("x-request-id");
  const requestId =
    incomingId && incomingId.trim().length > 0 && incomingId.length <= 128
      ? incomingId.trim()
      : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}

morgan.token("request-id", (req: Request) => req.requestId ?? "-");

export const requestLogger = morgan(
  env.isProduction
    ? ":request-id :remote-addr :method :url :status :res[content-length] - :response-time ms"
    : "[:request-id] :method :url :status :response-time ms",
  {
    skip: () => env.isTest,
  }
);
