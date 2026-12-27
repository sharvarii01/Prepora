import type { IncomingMessage, ServerResponse } from "node:http";
import mongoose from "mongoose";
import { app } from "../src/app";
import { connectDatabase } from "../src/config/database";
import { seedAchievements } from "../src/services/arena-seed.service";
import { seedCompanyProfiles } from "../src/services/company-seed.service";
import { seedRbacDefaults } from "../src/services/rbac-seed.service";

let initPromise: Promise<void> | null = null;

async function ensureInitialized(): Promise<void> {
  if (initPromise && mongoose.connection.readyState !== 1) {
    initPromise = null;
  }

  if (!initPromise) {
    initPromise = (async () => {
      const dbState = await connectDatabase();
      if (dbState === "connected") {
        await Promise.all([
          seedRbacDefaults(),
          seedCompanyProfiles(),
          seedAchievements(),
        ]);
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await ensureInitialized();
  (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
}
