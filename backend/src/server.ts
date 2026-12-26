import type { Server } from "node:http";
import { app } from "./app";
import { connectDatabase, disconnectDatabase } from "./config/database";
import { env } from "./config/env";
import { seedAchievements } from "./services/arena-seed.service";
import { seedCompanyProfiles } from "./services/company-seed.service";
import { seedRbacDefaults } from "./services/rbac-seed.service";

let server: Server | null = null;
let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.info(`\n[SERVER] Received ${signal}. Initiating graceful shutdown...`);

  const forceExitTimer = setTimeout(() => {
    console.error("[SERVER] Graceful shutdown timed out. Forcing exit.");
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server?.close((err) => (err ? reject(err) : resolve()));
      });
      console.info("[SERVER] HTTP server closed");
    }

    await disconnectDatabase();
    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (error) {
    console.error("[SERVER] Error during shutdown:", error);
    clearTimeout(forceExitTimer);
    process.exit(1);
  }
}

async function bootstrap(): Promise<void> {
  const dbState = await connectDatabase();
  if (dbState === "connected") {
    await seedRbacDefaults();
    await seedCompanyProfiles();
    await seedAchievements();
  }

  server = app.listen(env.PORT, () => {
    console.info(`[SERVER] PREPORA API running on http://localhost:${env.PORT}`);
    console.info(`[SERVER] Health check: http://localhost:${env.PORT}/api/v1/health`);
    console.info(`[SERVER] Environment: ${env.NODE_ENV}`);
  });

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  process.on("unhandledRejection", (reason) => {
    console.error("[SERVER] Unhandled Promise Rejection:", reason);
    if (env.isProduction) {
      void shutdown("unhandledRejection");
    }
  });

  process.on("uncaughtException", (error) => {
    console.error("[SERVER] Uncaught Exception:", error);
    void shutdown("uncaughtException");
  });
}

void bootstrap();
