import mongoose from "mongoose";
import { DEFAULT_ACHIEVEMENTS } from "../config/achievements";
import { Achievement } from "../models";

export async function seedAchievements(): Promise<void> {
  if (mongoose.connection.readyState !== 1) return;

  for (const item of DEFAULT_ACHIEVEMENTS) {
    await Achievement.findOneAndUpdate(
      { key: item.key },
      { $setOnInsert: item },
      { upsert: true, new: true }
    );
  }

  console.info(`[ARENA] Verified ${DEFAULT_ACHIEVEMENTS.length} achievement badges`);
}
