import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";

import {
  Challenge,
  ChallengeEvaluation,
  ChallengeSubmission,
  InterviewQuestion,
  User,
} from "../src/models";
import * as arenaService from "../src/services/arena.service";
import { seedCompanyProfiles } from "../src/services/company-seed.service";
import * as interviewService from "../src/services/interview.service";
import { seedRbacDefaults } from "../src/services/rbac-seed.service";
import * as recruiterService from "../src/services/recruiter.service";
import { hashPassword } from "../src/utils/crypto";

const originalFetch = globalThis.fetch;

function mockGroqJson(obj: unknown): Response {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content: JSON.stringify(obj) }, finish_reason: "stop" }],
      usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

describe("Final Compliance Audit Fixes (Tasks 1, 3, 4)", () => {
  before(async () => {
    const uri = process.env.MONGODB_URI;
    assert.ok(uri, "MONGODB_URI required");
    await mongoose.connect(uri, { dbName: "prepora_test_b4", serverSelectionTimeoutMS: 10000 });
    await mongoose.connection.db!.dropDatabase();
    await seedRbacDefaults();
    await seedCompanyProfiles();
  });

  after(async () => {
    globalThis.fetch = originalFetch;
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.db!.dropDatabase();
      await mongoose.disconnect();
    }
  });

  beforeEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("Task 1D: skipInterviewQuestion prevents duplicate questions and leaves question pending on exhaustion", async () => {
    const user = await User.create({
      fullName: "Skip Dup User",
      email: `skipdup1.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    const dupQ = {
      domain: "DSA",
      concept: "Linked Lists",
      difficulty: "beginner",
      isFollowUp: false,
      questionText: "Explain how a singly linked list works and its insertion complexity.",
      expectedKeyPoints: ["Nodes", "Pointers", "Complexity"],
    };

    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      return mockGroqJson(dupQ);
    };

    const created = await interviewService.createInterviewSession({
      userId: String(user._id),
      domains: ["DSA"],
      difficulty: "beginner",
      durationMinutes: 15,
      totalQuestions: 3,
    });

    calls = 0;
    await assert.rejects(
      () =>
        interviewService.skipInterviewQuestion({
          userId: String(user._id),
          interviewId: created.interview.id,
          questionId: created.currentQuestion.id,
          timeTakenSeconds: 5,
        }),
      (err: unknown) => (err as { statusCode?: number }).statusCode === 503
    );

    assert.equal(calls, 3, "Must retry twice after initial duplicate (3 calls total)");
    const q1 = await InterviewQuestion.findById(created.currentQuestion.id);
    assert.equal(q1?.status, "pending");
  });

  it("Task 3E: skipCompanyQuestion prevents duplicate questions and leaves question pending on exhaustion", async () => {
    const user = await User.create({
      fullName: "Skip Dup Recruiter User",
      email: `skipdup3.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    const dupQ = {
      domain: "Technical Round",
      concept: "Database Sharding",
      difficulty: "beginner",
      isFollowUp: false,
      questionText: "How would you design horizontal sharding for a large relational database?",
      expectedKeyPoints: ["Shard key", "Rebalancing", "Cross-shard joins"],
    };

    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      return mockGroqJson(dupQ);
    };

    const created = await recruiterService.createCompanySession({
      userId: String(user._id),
      companySlug: "google",
      targetRole: "Software Engineer",
      experienceLevel: "fresher",
      difficulty: "beginner",
      durationMinutes: 15,
      selectedRounds: ["technical"],
      questionsPerRound: 2,
    });
    const detail = await recruiterService.getSessionDetail(String(user._id), created.session.id);

    calls = 0;
    await assert.rejects(
      () =>
        recruiterService.skipCompanyQuestion({
          userId: String(user._id),
          sessionId: created.session.id,
          questionId: detail.currentQuestion!.id,
          timeTakenSeconds: 5,
        }),
      (err: unknown) => (err as { statusCode?: number }).statusCode === 503
    );

    assert.equal(calls, 3, "Must retry twice after initial duplicate (3 calls total)");
    const q1 = await InterviewQuestion.findById(detail.currentQuestion!.id);
    assert.equal(q1?.status, "pending");
  });

  it("Task 4E: getUserArenaStats returns completed challengeHistory with scores and XP", async () => {
    const user = await User.create({
      fullName: "Arena History User",
      email: `arenahist.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    const ch = await Challenge.create({
      title: "Rate Limiter Design",
      description: "Design a token bucket rate limiter.",
      promptText: "Explain how to implement a distributed token bucket rate limiter.",
      category: "technical",
      cadence: "daily",
      difficulty: "intermediate",
      baseXp: 60,
      expectedKeyPoints: ["Redis", "Atomic ops"],
      periodKey: "2099-02-01",
      startsAt: new Date(),
      deadlineAt: new Date(Date.now() + 86_400_000),
      createdByType: "admin",
    });

    const sub = await ChallengeSubmission.create({
      challengeId: ch._id,
      userId: user._id,
      responseText: "Use Redis Lua scripts for atomic token refill and decrement.",
      timeTakenSeconds: 120,
    });

    await ChallengeEvaluation.create({
      submissionId: sub._id,
      challengeId: ch._id,
      userId: user._id,
      correctness: 85,
      technicalUnderstanding: 88,
      problemSolving: 82,
      responseQuality: 84,
      communication: 80,
      overallScore: 84,
      feedback: "Strong distributed concurrency answer.",
      xpAwarded: 92,
      xpBreakdown: {
        baseXp: 60,
        difficultyMultiplier: 1.4,
        scoreFactor: 1.07,
        streakBonus: 0,
      },
      evaluatedByProvider: "groq",
    });

    const stats = await arenaService.getUserArenaStats(String(user._id));
    assert.equal(stats.challengeHistory.length, 1);
    assert.equal(stats.challengeHistory[0].title, "Rate Limiter Design");
    assert.equal(stats.challengeHistory[0].overallScore, 84);
    assert.equal(stats.challengeHistory[0].xpAwarded, 92);
  });
});
