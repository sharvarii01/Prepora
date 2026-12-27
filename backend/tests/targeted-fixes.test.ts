import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Request, Response } from "express";
import mongoose from "mongoose";

import { requireAuth } from "../src/middleware/auth.middleware";
import {
  LoginActivity,
  PlacementReadiness,
  ReadinessConfig,
  ReadinessHistory,
  Session,
  User,
} from "../src/models";
import * as authService from "../src/services/auth.service";
import { computeNextDifficulty } from "../src/services/interview-ai.service";
import { seedRbacDefaults } from "../src/services/rbac-seed.service";
import * as readinessService from "../src/services/readiness.service";
import { classifyCandidate } from "../src/services/readiness-calculator";
import { hashPassword } from "../src/utils/crypto";
import { isDuplicateQuestion, isRepeatedAnswer } from "../src/utils/text-similarity";

function makeDevice(id: string, browser = "Chrome", os = "Windows") {
  return {
    deviceName: `${browser} on ${os} (${id})`,
    deviceType: "desktop",
    browser,
    os,
    ipAddress: "127.0.0.1",
    userAgent: `TestAgent/${id}`,
    deviceFingerprint: `fp-${id}`,
  };
}

async function runRequireAuth(accessToken: string): Promise<{ ok: boolean; statusCode?: number; code?: string }> {
  return new Promise((resolve) => {
    const req = {
      cookies: { prepora_access: accessToken },
      headers: {},
      originalUrl: "/api/v1/interviews",
    } as unknown as Request;
    const res = {} as Response;
    void requireAuth(req, res, (err?: unknown) => {
      if (err) {
        const e = err as { statusCode?: number; code?: string };
        resolve({ ok: false, statusCode: e.statusCode, code: e.code });
      } else {
        resolve({ ok: true });
      }
    });
  });
}

describe("Targeted Fixes Regression Suite (Corrections 1-3)", () => {
  before(async () => {
    const uri = process.env.MONGODB_URI;
    assert.ok(uri, "MONGODB_URI required");
    await mongoose.connect(uri, { dbName: "prepora_test_targeted", serverSelectionTimeoutMS: 10000 });
    await mongoose.connection.db!.dropDatabase();
    await seedRbacDefaults();
  });

  after(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.db!.dropDatabase();
      await mongoose.disconnect();
    }
  });

  // ---------------------------------------------------------------------------
  // Correction 1: Adaptive Interview duplicate-question detection
  // ---------------------------------------------------------------------------
  it("C1: detects exact & paraphrased duplicates while allowing valid same-concept follow-ups", () => {
    const prior = [
      { questionText: "What is polymorphism in Java?", concept: "Polymorphism" },
    ];

    // Exact duplicate -> rejected
    assert.equal(
      isDuplicateQuestion("What is polymorphism in Java?", "Polymorphism", prior),
      true
    );

    // Slightly different wording, identical meaning -> rejected
    assert.equal(
      isDuplicateQuestion("Explain polymorphism in Java.", "Polymorphism", prior),
      true
    );
    assert.equal(
      isDuplicateQuestion("Please define polymorphism in Java briefly", "OOP Polymorphism", prior),
      true
    );

    // Valid contextual follow-up within the SAME concept -> ALLOWED
    assert.equal(
      isDuplicateQuestion(
        "How does runtime polymorphism work through method overriding?",
        "Polymorphism",
        prior
      ),
      false
    );
    assert.equal(
      isDuplicateQuestion(
        "What is the difference between compile-time overloading and runtime dispatch in Java?",
        "Polymorphism",
        prior
      ),
      false
    );

    // Repeated-answer detection still functional
    assert.equal(
      isRepeatedAnswer(
        "Hash tables use buckets and chaining for constant average time lookup.",
        ["Hash tables use buckets and chaining for constant average time lookup."]
      ),
      true
    );
    assert.equal(
      isRepeatedAnswer(
        "Binary search halves a sorted array on every iteration for logarithmic lookup.",
        ["Hash tables use buckets and chaining for constant average time lookup."]
      ),
      false
    );

    // Existing difficulty adaptation unchanged
    assert.equal(computeNextDifficulty("intermediate", 85, false).nextDifficulty, "advanced");
    assert.equal(computeNextDifficulty("intermediate", 40, false).nextDifficulty, "beginner");
    assert.equal(computeNextDifficulty("intermediate", 65, false).nextDifficulty, "intermediate");
  });

  // ---------------------------------------------------------------------------
  // Correction 2: Explicit Placement Readiness classifications
  // ---------------------------------------------------------------------------
  it("C2: supports explicit Placement Ready, Needs Improvement, and High Potential Candidate classifications", async () => {
    const thresholds = {
      placementReadyMin: 80,
      needsImprovementMin: 50,
      highPotentialMinScore: 65,
      highPotentialMinGrowth: 5,
    };

    const ready = classifyCandidate({ overallScore: 84, previousScore: 82, thresholds });
    assert.equal(ready.classification, "Placement Ready");
    assert.equal(ready.isHighPotential, false);

    const highPot = classifyCandidate({ overallScore: 72, previousScore: 64, thresholds });
    assert.equal(highPot.classification, "High Potential Candidate");
    assert.equal(highPot.isHighPotential, true);

    const needsImp = classifyCandidate({ overallScore: 68, previousScore: 66, thresholds });
    assert.equal(needsImp.classification, "Needs Improvement");
    assert.equal(needsImp.isHighPotential, false);

    // Configurable threshold honored (lowering highPotentialMinGrowth to 2 elevates 68/+2)
    const custom = classifyCandidate({
      overallScore: 68,
      previousScore: 66,
      thresholds: { ...thresholds, highPotentialMinGrowth: 2 },
    });
    assert.equal(custom.classification, "High Potential Candidate");

    // Persistence, historical preservation & API response consistency
    const user = await User.create({
      fullName: "C2 Classification User",
      email: `c2.cls.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    // Configure weights: 100% technicalKnowledge for deterministic score control
    await ReadinessConfig.findOneAndUpdate(
      { key: "default" },
      {
        $set: {
          weights: {
            resumeQuality: 0,
            technicalKnowledge: 100,
            interviewPerformance: 0,
            problemSolving: 0,
            communication: 0,
            industryRelevance: 0,
          },
          thresholds,
        },
      },
      { upsert: true }
    );

    // Initial snapshot: 60 -> Needs Improvement
    const snap1 = await readinessService.recalculatePlacementReadiness(
      String(user._id),
      "skill_assessment",
      [{ category: "dsa", score: 60 }]
    );
    assert.equal(snap1.readiness.classification, "Needs Improvement");

    // Growth snapshot: 60 -> 72 (+12 >= 5, 72 >= 65) -> High Potential Candidate
    const snap2 = await readinessService.recalculatePlacementReadiness(
      String(user._id),
      "skill_assessment",
      [{ category: "dsa", score: 72 }]
    );
    assert.equal(snap2.readiness.classification, "High Potential Candidate");
    assert.equal(snap2.readiness.isHighPotential, true);

    // Historical record #1 preserved its original "Needs Improvement" classification
    const history = await ReadinessHistory.find({ userId: user._id }).sort({ recordedAt: 1 }).lean();
    assert.equal(history.length, 2);
    assert.equal(history[0].classification, "Needs Improvement");
    assert.equal(history[1].classification, "High Potential Candidate");

    // API dashboard response matches persisted DB record
    const dash = await readinessService.getReadinessDashboard(String(user._id));
    const dbRecord = await PlacementReadiness.findOne({ userId: user._id }).lean();
    assert.equal(dash.readiness?.classification, dbRecord?.classification);
    assert.equal(dash.readiness?.classification, "High Potential Candidate");
  });

  // ---------------------------------------------------------------------------
  // Correction 3: Cross-device single active session enforcement
  // ---------------------------------------------------------------------------
  it("C3: enforces single active session across devices, revokes old tokens, and handles concurrent logins safely", async () => {
    const email = `c3.sess.${Date.now()}@example.com`;
    const password = "Strong!Pass#2026";
    const user = await User.create({
      fullName: "C3 Session User",
      email,
      passwordHash: await hashPassword(password),
      role: "student",
      isEmailVerified: true,
    });

    // 1. Login from Device A
    const loginA = await authService.loginUser({ email, password }, makeDevice("dev-A", "Chrome", "Windows"));
    const checkA1 = await runRequireAuth(loginA.accessToken);
    assert.equal(checkA1.ok, true, "Device A access token should initially be valid");

    // 2. Login from Device B -> invalidates Device A
    const loginB = await authService.loginUser({ email, password }, makeDevice("dev-B", "Safari", "macOS"));

    const sessA = await Session.findOne({ sessionId: loginA.sessionId }).lean();
    const sessB = await Session.findOne({ sessionId: loginB.sessionId }).lean();
    assert.equal(sessA?.isRevoked, true, "Device A session must be persisted as revoked");
    assert.equal(sessB?.isRevoked, false, "Device B session must remain active");

    // Previous access token (Device A) rejected
    const checkA2 = await runRequireAuth(loginA.accessToken);
    assert.equal(checkA2.ok, false);
    assert.equal(checkA2.statusCode, 401);
    assert.equal(checkA2.code, "SESSION_REVOKED");

    // Previous refresh token (Device A) rejected
    await assert.rejects(
      () => authService.refreshAuthSession(loginA.refreshToken, makeDevice("dev-A", "Chrome", "Windows")),
      (err: unknown) => (err as { statusCode?: number }).statusCode === 401
    );

    // New session (Device B) valid on both access-token middleware and refresh
    const checkB = await runRequireAuth(loginB.accessToken);
    assert.equal(checkB.ok, true);
    const refreshedB = await authService.refreshAuthSession(
      loginB.refreshToken,
      makeDevice("dev-B", "Safari", "macOS")
    );
    assert.equal(refreshedB.sessionId, loginB.sessionId);

    // 3. Simultaneous logins across 4 distinct devices (below AUTH_MAX_FAILED_ATTEMPTS=5
    // lockout slot budget) -> strictly 1 active session survives
    const parallel = await Promise.all(
      Array.from({ length: 4 }, (_, i) =>
        authService.loginUser({ email, password }, makeDevice(`race-${i}`, "Firefox", "Linux"))
      )
    );
    const activeAfterRace = await Session.find({ userId: user._id, isRevoked: false }).lean();
    const freshUser = await User.findById(user._id).lean();
    assert.equal(
      activeAfterRace.length,
      1,
      `Expected strictly 1 active session after parallel logins, found ${activeAfterRace.length}`
    );
    assert.equal(activeAfterRace[0].sessionId, freshUser?.activeSessionId);

    // Losing parallel sessions must all fail access-token check
    const winnerSid = freshUser!.activeSessionId!;
    for (const p of parallel) {
      const res = await runRequireAuth(p.accessToken);
      assert.equal(res.ok, p.sessionId === winnerSid);
    }

    // 4. Session termination revokes the winning session and clears activeSessionId
    await authService.logoutSession(winnerSid);
    const checkAfterLogout = await runRequireAuth(
      parallel.find((p) => p.sessionId === winnerSid)!.accessToken
    );
    assert.equal(checkAfterLogout.ok, false);
    const userAfterLogout = await User.findById(user._id).lean();
    assert.equal(userAfterLogout?.activeSessionId, null);

    // 5. Login history preserved across devices
    const historyCount = await LoginActivity.countDocuments({ userId: user._id, status: "success" });
    assert.equal(historyCount, 6, "1 (A) + 1 (B) + 4 (parallel) successful logins preserved");
  });
});
