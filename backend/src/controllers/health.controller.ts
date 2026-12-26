import type { Request, Response } from "express";
import { getHealthReport } from "../services/health.service";
import { sendResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const getHealth = asyncHandler(async (_req: Request, res: Response) => {
  const report = getHealthReport();
  const statusCode = report.status === "healthy" ? 200 : 503;

  sendResponse(
    res,
    statusCode,
    report.status === "healthy"
      ? "PREPORA backend service is operational"
      : "PREPORA backend service is running with degraded dependencies",
    report
  );
});
