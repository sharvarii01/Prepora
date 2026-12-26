import { getDatabaseStatus } from "../config/database";
import { env } from "../config/env";
import type { HealthReport } from "../types";
import { aiService } from "./ai";

export function getHealthReport(): HealthReport {
  const database = getDatabaseStatus();
  const aiStatus = aiService.getStatus();
  const emailConfigured = Boolean(
    env.EMAIL_HOST && env.EMAIL_PORT && env.EMAIL_USER && env.EMAIL_PASSWORD
  );

  // If MONGODB_URI is configured but not connected, mark overall health as degraded.
  const isHealthy = database.state === "connected" || database.state === "unconfigured";

  return {
    service: "PREPORA API",
    tagline: "Prepare. Perform. Progress.",
    status: isHealthy ? "healthy" : "degraded",
    environment: env.NODE_ENV,
    version: "v1",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database,
    services: {
      ai: {
        provider: aiStatus.provider,
        configured: aiStatus.configured,
        model: aiStatus.model,
      },
      email: {
        configured: emailConfigured,
      },
    },
  };
}
