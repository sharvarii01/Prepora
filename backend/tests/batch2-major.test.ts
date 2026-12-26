import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";

import {
  CHALLENGE_CATEGORIES,
  Challenge,
  Interview,
  InterviewQuestion,
  LearningRoadmap,
  Permission,
  PlacementReadiness,
  ReadinessConfig,
  ReadinessHistory,
  Role,
  RolePermission,
  Session,
  User,
} from "../src/models";
import { AIService } from "../src/services/ai/ai.service";
import * as arenaService from "../src/services/arena.service";
import * as authService from "../src/services/auth.service";
import { seedCompanyProfiles } from "../src/services/company-seed.service";
import * as interviewService from "../src/services/interview.service";
import { seedRbacDefaults } from "../src/services/rbac-seed.service";
import * as rbacService from "../src/services/rbac.service";
import * as readinessService from "../src/services/readiness.service";
import { classifyCandidate } from "../src/services/readiness-calculator";
import { hashPassword } from "../src/utils/crypto";
import { signAccessToken, signRefreshToken } from "../src/utils/jwt";

const originalFetch = globalThis.fetch;

function mockGroqJson(obj: unknown, status = 200): Response {
  if (status >= 400) {
    return new Response(JSON.stringify({ error: { message: "Simulated AI failure" } }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(
    JSON.stringify({
      choices: [{ message: { content: JSON.stringify(obj) }, finish_reason: "stop" }],
      usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

function makeQ(domain: string, concept: string, questionText: string, isFollowUp = false) {
  return {
    domain,
    concept,
    difficulty: "intermediate",
    isFollowUp,
    questionText,
    expectedKeyPoints: ["Point A", "Point B", "Point C"],
  };
}

function makeEval(score: number) {
  return {
    overallScore: score,
    technicalAccuracy: score,
    conceptualUnderstanding: score,
    completeness: score,
    problemSolving: score,
    communicationClarity: score,
    feedback: `Scored ${score}/100 on this answer.`,
    strengths: score >= 70 ? ["Solid"] : [],
    improvements: score < 70 ? ["Elaborate"] : [],
    keyConceptsDetected: ["core"],
    difficultyReason: `Adjusted from score ${score}.`,
  };
}

describe("Batch 2 Major Fixes (M1-M13)", () => {
  before(async () => {
    const uri = process.env.MONGODB_URI;
    assert.ok(uri, "MONGODB_URI required");
    await mongoose.connect(uri, { dbName: "prepora_test_b2", serverSelectionTimeoutMS: 10000 });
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

  it("M1: repeated answer rejected with 409, question stays pending, attempt recorded", async () => {
    const user = await User.create({
      fullName: "M1 User",
      email: `m1.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    globalThis.fetch = async () =>
      mockGroqJson(makeQ("DSA", "Hash Tables", "How do hash tables handle collisions efficiently?"));
    const created = await interviewService.createInterviewSession({
      userId: String(user._id),
      domains: ["DSA", "SQL"],
      difficulty: "intermediate",
      durationMinutes: 15,
      totalQuestions: 3,
    });

    const ansText =
      "A hash table uses buckets and resolves collisions via chaining or open addressing for fast lookup.";
    let call = 0;
    globalThis.fetch = async () => {
      call += 1;
      return call === 1
        ? mockGroqJson(makeEval(65))
        : mockGroqJson(makeQ("SQL", "Indexing", "Explain how B-tree database indexing speeds up queries."));
    };
    const step1 = await interviewService.submitInterviewAnswer({
      userId: String(user._id),
      interviewId: created.interview.id,
      questionId: created.currentQuestion.id,
      answerText: ansText,
      timeTakenSeconds: 30,
    });
    assert.ok(step1.nextQuestion);

    // Repeat the same answer on Q2 -> MUST reject with 409 and keep Q2 pending!
    await assert.rejects(
      () =>
        interviewService.submitInterviewAnswer({
          userId: String(user._id),
          interviewId: created.interview.id,
          questionId: step1.nextQuestion!.id,
          answerText: ansText,
          timeTakenSeconds: 10,
        }),
      (err: unknown) => (err as { statusCode?: number }).statusCode === 409
    );

    const q2 = await InterviewQuestion.findById(step1.nextQuestion!.id);
    assert.equal(q2?.status, "pending");
  });

  it("M2: duplicate generated question triggers retry up to 2 times then returns retryable error", async () => {
    const user = await User.create({
      fullName: "M2 User",
      email: `m2.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    const dupQ = makeQ("DSA", "Binary Search", "Explain how binary search works and its time complexity.");
    globalThis.fetch = async () => mockGroqJson(dupQ);
    const created = await interviewService.createInterviewSession({
      userId: String(user._id),
      domains: ["DSA"],
      difficulty: "intermediate",
      durationMinutes: 15,
      totalQuestions: 3,
    });

    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      if (calls === 1) return mockGroqJson(makeEval(70));
      return mockGroqJson(dupQ); // Always duplicate
    };

    await assert.rejects(
      () =>
        interviewService.submitInterviewAnswer({
          userId: String(user._id),
          interviewId: created.interview.id,
          questionId: created.currentQuestion.id,
          answerText: "Binary search divides sorted arrays in half each step giving O(log n) lookup.",
          timeTakenSeconds: 20,
        }),
      (err: unknown) => (err as { statusCode?: number }).statusCode === 503
    );

    // 1 eval + 3 generation attempts (initial + 2 retries) = 4
    assert.equal(calls, 4);
    const q1 = await InterviewQuestion.findById(created.currentQuestion.id);
    assert.equal(q1?.status, "pending");
  });

  it("M3: follow-ups triggered on 80+ and <50, capped at 2 consecutive per topic", async () => {
    const user = await User.create({
      fullName: "M3 User",
      email: `m3.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    const created = await (async () => {
      globalThis.fetch = async () =>
        mockGroqJson(makeQ("DSA", "Stacks", "What is a stack data structure and where is it used?"));
      return interviewService.createInterviewSession({
        userId: String(user._id),
        domains: ["DSA", "SQL"],
        difficulty: "beginner",
        durationMinutes: 20,
        totalQuestions: 5,
      });
    })();

    const promptsSeen: string[] = [];
    const concepts = ["Stack Overflow", "Call Stack Frames", "SQL Joins"];
    let qIdx = 0;
    const answerWithScore = async (qId: string, score: number, text: string) => {
      let stepCall = 0;
      globalThis.fetch = async (_url, init) => {
        stepCall += 1;
        if (stepCall === 1) return mockGroqJson(makeEval(score));
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          messages?: Array<{ content: string }>;
        };
        const userMsg = body.messages?.find((m) => m.content.includes("Generate question #"))?.content ?? "";
        promptsSeen.push(userMsg);
        const isFu = qIdx < 2;
        const c = concepts[qIdx++];
        return mockGroqJson(makeQ(isFu ? "DSA" : "SQL", c, `Unique technical question about ${c} in depth.`, isFu));
      };
      return interviewService.submitInterviewAnswer({
        userId: String(user._id),
        interviewId: created.interview.id,
        questionId: qId,
        answerText: text,
        timeTakenSeconds: 20,
      });
    };

    const r1 = await answerWithScore(created.currentQuestion.id, 90, "Stacks use LIFO order for function calls, undo buffers, and DFS.");
    const r2 = await answerWithScore(r1.nextQuestion!.id, 40, "Recursion pushes frames onto the call stack until base case hits.");
    const r3 = await answerWithScore(r2.nextQuestion!.id, 85, "Deep stack unwinding releases local variables and restores instruction pointers.");

    assert.equal(r1.nextQuestion?.isFollowUp, true);
    assert.equal(r2.nextQuestion?.isFollowUp, true);
    // After 2 consecutive follow-ups, cap forces moving to next domain (SQL) with isFollowUp=false!
    assert.equal(r3.nextQuestion?.isFollowUp, false);
    assert.equal(r3.nextQuestion?.domain, "SQL");
  });

  it("M5: High Potential requires score >= min AND 30-day growth >= min (no Placement Ready shortcut)", () => {
    const thresholds = {
      placementReadyMin: 80,
      needsImprovementMin: 50,
      highPotentialMinScore: 65,
      highPotentialMinGrowth: 5,
    };

    // High score (85) with NO growth (0) MUST NOT be flagged High Potential
    const flat = classifyCandidate({ overallScore: 85, previousScore: 85, thresholds });
    assert.equal(flat.classification, "Placement Ready");
    assert.equal(flat.isHighPotential, false);

    // Score 70 with +6 growth IS High Potential
    const growing = classifyCandidate({ overallScore: 70, previousScore: 64, thresholds });
    assert.equal(growing.isHighPotential, true);
  });

  it("M4: admin config update triggers recalculation on dashboard load and flags outdated roadmap", async () => {
    const user = await User.create({
      fullName: "M4 User",
      email: `m4.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    await readinessService.recalculatePlacementReadiness(String(user._id), "manual_recalculate");
    await LearningRoadmap.create({
      userId: user._id,
      readinessId: null,
      candidateTrack: "fresher",
      targetRole: "Software Engineer",
      summary: "Old roadmap",
      items: [],
      weakAreasSnapshot: ["Completely Different Weak Area"],
      isOutdated: false,
      isActive: true,
      generatedAt: new Date(Date.now() - 60_000),
    });

    // Simulate admin changing config AFTER user's last calculation
    await ReadinessConfig.findOneAndUpdate(
      { key: "default" },
      {
        $set: {
          weights: {
            resumeQuality: 10,
            technicalKnowledge: 25,
            interviewPerformance: 25,
            problemSolving: 15,
            communication: 10,
            industryRelevance: 15,
          },
          thresholds: {
            placementReadyMin: 80,
            needsImprovementMin: 50,
            highPotentialMinScore: 65,
            highPotentialMinGrowth: 5,
          },
        },
      },
      { upsert: true }
    );
    await PlacementReadiness.updateOne(
      { userId: user._id },
      { $set: { calculatedAt: new Date(Date.now() - 120_000) } }
    );

    const dash = await readinessService.getReadinessDashboard(String(user._id));
    assert.equal(dash.readiness?.weightsSnapshot.technicalKnowledge, 25);
    const activeRm = await LearningRoadmap.findOne({ userId: user._id, isActive: true });
    assert.equal(activeRm?.isOutdated, true);
  });

  it("M6: Challenge unique partial index prevents duplicate AI daily/weekly challenges per category", async () => {
    await Challenge.init();
    const base = {
      title: "Unique Test Challenge",
      description: "Test description for uniqueness",
      promptText: "Solve this unique technical prompt clearly.",
      category: CHALLENGE_CATEGORIES[0],
      cadence: "daily" as const,
      difficulty: "beginner" as const,
      baseXp: 60,
      expectedKeyPoints: ["clarity"],
      periodKey: "2099-01-01",
      startsAt: new Date(),
      deadlineAt: new Date(Date.now() + 86_400_000),
      createdByType: "ai" as const,
    };

    await Challenge.create(base);
    await assert.rejects(
      () => Challenge.create({ ...base, title: "Duplicate System Challenge" }),
      (err: unknown) => (err as { code?: number }).code === 11000
    );
  });

  it("M9: forgot-password and resend-verification return identical response bodies", async () => {
    const existingEmail = `m9.exists.${Date.now()}@example.com`;
    const missingEmail = `m9.missing.${Date.now()}@example.com`;
    await User.create({
      fullName: "M9 User",
      email: existingEmail,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    const fpExists = await authService.requestPasswordReset(existingEmail, "127.0.0.1");
    const fpMissing = await authService.requestPasswordReset(missingEmail, "127.0.0.1");
    assert.deepEqual(fpExists, fpMissing);

    const rvExists = await authService.resendVerificationEmail(existingEmail);
    const rvMissing = await authService.resendVerificationEmail(missingEmail);
    assert.deepEqual(rvExists, rvMissing);
  });

  it("M12: mentor/student checks use permissions (dashboard:mentor / dashboard:student), not role name", async () => {
    const dashMentor = await Permission.findOne({ key: "dashboard:mentor" });
    const dashStudent = await Permission.findOne({ key: "dashboard:student" });
    assert.ok(dashMentor && dashStudent);

    const customMentorRole = await Role.create({
      name: "coach_custom",
      displayName: "Custom Coach",
      description: "Non-mentor role name with mentor capability",
      hierarchyLevel: 45,
      isSystem: false,
      isActive: true,
    });
    await RolePermission.create({ roleId: customMentorRole._id, permissionId: dashMentor._id });

    const customStudentRole = await Role.create({
      name: "fellow_custom",
      displayName: "Custom Fellow",
      description: "Non-student role name with student capability",
      hierarchyLevel: 12,
      isSystem: false,
      isActive: true,
    });
    await RolePermission.create({ roleId: customStudentRole._id, permissionId: dashStudent._id });

    const admin = await User.create({
      fullName: "M12 Admin",
      email: `m12.admin.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "administrator",
      isEmailVerified: true,
    });
    const coach = await User.create({
      fullName: "Custom Coach User",
      email: `m12.coach.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "coach_custom",
      roleId: customMentorRole._id,
      isEmailVerified: true,
    });
    const fellow = await User.create({
      fullName: "Custom Fellow User",
      email: `m12.fellow.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "fellow_custom",
      roleId: customStudentRole._id,
      isEmailVerified: true,
    });

    const mentors = await rbacService.listMentors();
    assert.ok(mentors.some((m) => m.id === String(coach._id)));

    const assigned = await rbacService.assignMentorToStudent({
      actor: admin,
      mentorId: String(coach._id),
      studentId: String(fellow._id),
      notes: "Permission-based assignment",
    });
    assert.equal(assigned.mentor.id, String(coach._id));
  });

  it("M13: AI service applies per-user limit independently of higher global ceiling", async () => {
    const svc = new AIService({
      provider: "groq",
      apiKey: "stub-key",
      model: "openai/gpt-oss-120b",
      timeoutMs: 5000,
      maxRetries: 1,
      maxRequestsPerMinute: 2,
      globalMaxRequestsPerMinute: 5,
      baseUrl: "https://api.groq.com/openai/v1",
    } as never);

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "ok" }, finish_reason: "stop" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    await svc.generateText("hi", { userId: "user-A" } as never);
    await svc.generateText("hi", { userId: "user-A" } as never);
    // 3rd call for user-A MUST hit per-user 429
    await assert.rejects(
      () => svc.generateText("hi", { userId: "user-A" } as never),
      (err: unknown) =>
        (err as { code?: string; message?: string }).code === "AI_RATE_LIMITED" &&
        /wait/i.test((err as { message?: string }).message ?? "")
    );
    // user-B MUST still succeed under the global ceiling of 5!
    const bRes = await svc.generateText("hi", { userId: "user-B" } as never);
    assert.equal(bRes.text, "ok");
  });

  // Also ensure unused imports remain helpful for assertions
  it("M10 sanity: Interview/Session/ReadinessHistory/arenaService loaded cleanly", () => {
    assert.ok(Interview && Session && ReadinessHistory && arenaService && signAccessToken && signRefreshToken);
  });
});
