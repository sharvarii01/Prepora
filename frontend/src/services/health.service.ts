import { apiRequest } from "@/services/api";
import type { HealthReport } from "@/types";

export interface HealthCheckResult {
  report: HealthReport;
  message: string;
  httpStatus: number;
  latencyMs: number;
}

export async function fetchBackendHealth(): Promise<HealthCheckResult> {
  const { payload, latencyMs, status } = await apiRequest<HealthReport>("/health", {
    method: "GET",
    cache: "no-store",
  });

  return {
    report: payload.data,
    message: payload.message,
    httpStatus: status,
    latencyMs,
  };
}
