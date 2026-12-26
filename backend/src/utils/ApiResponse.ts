import type { Response } from "express";
import type { ApiResponsePayload } from "../types";

export function sendResponse<T>(
  res: Response,
  statusCode: number,
  message: string,
  data: T,
  meta?: Record<string, unknown>
): Response<ApiResponsePayload<T>> {
  const payload: ApiResponsePayload<T> = {
    success: true,
    message,
    data,
    ...(meta ? { meta } : {}),
    timestamp: new Date().toISOString(),
  };

  return res.status(statusCode).json(payload);
}
