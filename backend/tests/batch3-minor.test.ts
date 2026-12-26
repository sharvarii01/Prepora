import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";

import {
  LeaderboardEntry,
  RankingHistory,
  User,
  UserAchievement,
  UserStreak,
} from "../src/models";
import * as arenaService from "../src/services/arena.service";
import { seedRbacDefaults } from "../src/services/rbac-seed.service";
import * as rbacService from "../src/services/rbac.service";
import { hashPassword } from "../src/utils/crypto";
import { extractDeviceContext } from "../src/utils/device";

describe("Batch 3 Minor Fixes (m1-m4)", () => {
  before(async () => {
    const uri = process.env.MONGODB_URI;
    assert.ok(uri, "MONGODB_URI required");
    await mongoose.connect(uri, { dbName: "prepora_test_b3", serverSelectionTimeoutMS: 10000 });
    await mongoose.connection.db!.dropDatabase();
    await seedRbacDefaults();
  });

  after(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.db!.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it("m1: stale currentStreak displays 0 when lastActiveDay is before yesterday (UTC)", async () => {
    const user = await User.create({
      fullName: "m1 Stale Streak User",
      email: `m1.stale.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    const threeDaysAgo = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
    await UserStreak.create({
      userId: user._id,
      currentStreak: 7,
      longestStreak: 7,
      lastActiveDay: threeDaysAgo,
      weeklyPeriodKey: "2026-W52",
    });

    const stats = await arenaService.getUserArenaStats(String(user._id));
    assert.equal(stats.summary.currentStreak, 0, "Stale streak older than yesterday must display 0");
    assert.equal(stats.summary.longestStreak, 7, "Longest streak stays preserved");
  });

  it("m3: deleteUserAccount removes leaderboard, ranking history, streak, and achievements", async () => {
    const admin = await User.create({
      fullName: "m3 Admin",
      email: `m3.admin.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "administrator",
      isEmailVerified: true,
    });
    const victim = await User.create({
      fullName: "m3 Victim",
      email: `m3.victim.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    await Promise.all([
      LeaderboardEntry.create({
        userId: victim._id,
        scope: "global",
        periodKey: "all",
        category: "all",
        totalXp: 150,
        challengesCompleted: 2,
        totalScoreSum: 160,
        averageScore: 80,
        currentStreak: 2,
        level: 2,
      }),
      RankingHistory.create({
        userId: victim._id,
        scope: "global",
        periodKey: "all",
        rank: 1,
        totalXp: 150,
        averageScore: 80,
        challengesCompleted: 2,
      }),
      UserStreak.create({
        userId: victim._id,
        currentStreak: 2,
        longestStreak: 2,
        totalXp: 150,
        level: 2,
        weeklyPeriodKey: "2026-W52",
      }),
      UserAchievement.create({
        userId: victim._id,
        achievementId: new mongoose.Types.ObjectId(),
        achievementKey: "first_challenge",
      }),
    ]);

    await rbacService.deleteUserAccount({ actor: admin, targetUserId: String(victim._id) });

    const [lb, rh, st, ua] = await Promise.all([
      LeaderboardEntry.countDocuments({ userId: victim._id }),
      RankingHistory.countDocuments({ userId: victim._id }),
      UserStreak.countDocuments({ userId: victim._id }),
      UserAchievement.countDocuments({ userId: victim._id }),
    ]);

    assert.equal(lb, 0, "Leaderboard entries must be removed");
    assert.equal(rh, 0, "Ranking history must be removed");
    assert.equal(st, 0, "User streak must be removed");
    assert.equal(ua, 0, "User achievements must be removed");
  });

  it("m4: extractDeviceContext distinguishes devices via prepora_device_id cookie", () => {
    const baseReq = {
      headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/120.0.0.0" },
      ip: "127.0.0.1",
      socket: { remoteAddress: "127.0.0.1" },
    };

    const devA = extractDeviceContext({
      ...baseReq,
      cookies: { prepora_device_id: "device-uuid-alpha" },
    } as never);
    const devB = extractDeviceContext({
      ...baseReq,
      cookies: { prepora_device_id: "device-uuid-beta" },
    } as never);

    assert.notEqual(
      devA.deviceFingerprint,
      devB.deviceFingerprint,
      "Identical browser+OS with different device-id cookies must produce distinct fingerprints"
    );
  });
});
