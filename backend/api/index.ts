import type { IncomingMessage, ServerResponse } from "node:http";
import mongoose from "mongoose";
import { app } from "../src/app";
import { DEFAULT_ACHIEVEMENTS } from "../src/config/achievements";
import { DEFAULT_COMPANY_PROFILES } from "../src/config/company-profiles";
import { connectDatabase } from "../src/config/database";
import { SYSTEM_PERMISSIONS, SYSTEM_ROLES } from "../src/config/permissions";
import { Achievement, CompanyProfile, Permission, Role } from "../src/models";
import { seedAchievements } from "../src/services/arena-seed.service";
import { seedCompanyProfiles } from "../src/services/company-seed.service";
import { seedRbacDefaults } from "../src/services/rbac-seed.service";

let initPromise: Promise<void> | null = null;

async function ensureSeededIfNeeded(): Promise<void> {
  // Single parallel metadata check (~1 RTT) instead of ~45 sequential upserts on every cold start
  const [permCount, roleCount, companyCount, achievementCount] = await Promise.all([
    Permission.estimatedDocumentCount(),
    Role.estimatedDocumentCount(),
    CompanyProfile.estimatedDocumentCount(),
    Achievement.estimatedDocumentCount(),
  ]);

  const tasks: Array<Promise<void>> = [];
  if (permCount < SYSTEM_PERMISSIONS.length || roleCount < SYSTEM_ROLES.length) {
    tasks.push(seedRbacDefaults());
  }
  if (companyCount < DEFAULT_COMPANY_PROFILES.length) {
    tasks.push(seedCompanyProfiles());
  }
  if (achievementCount < DEFAULT_ACHIEVEMENTS.length) {
    tasks.push(seedAchievements());
  }

  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
}

async function ensureInitialized(): Promise<void> {
  if (initPromise && mongoose.connection.readyState !== 1) {
    initPromise = null;
  }

  if (!initPromise) {
    initPromise = (async () => {
      const dbState = await connectDatabase();
      if (dbState === "connected") {
        await ensureSeededIfNeeded();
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
