import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";

import {
  CompanyInterviewReport,
  CompanyInterviewSession,
  CompanyProfile,
  Interview,
  InterviewAnswer,
  InterviewQuestion,
  InterviewReport,
  Permission,
  Role,
  RolePermission,
  SkillAssessment,
  User,
} from "../src/models";
import * as authService from "../src/services/auth.service";
import { seedCompanyProfiles } from "../src/services/company-seed.service";
import * as interviewService from "../src/services/interview.service";
import { seedRbacDefaults } from "../src/services/rbac-seed.service";
import * as rbacService from "../src/services/rbac.service";
import * as readinessService from "../src/services/readiness.service";
import * as recruiterService from "../src/services/recruiter.service";
import { hashPassword } from "../src/utils/crypto";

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

function makeQuestionPayload(num: number, domain = "DSA", concept?: string) {
  return {
    domain,
    concept: concept ?? `Concept-${num}-${Math.random().toString(36).slice(2, 6)}`,
    difficulty: "beginner",
    questionText: `Explain ${concept ?? `topic ${num}`} in detail with an example.`,
    isFollowUp: false,
    expectedKeyPoints: ["Definition", "Complexity", "Example"],
  };
}

function makeEvalPayload(score: number) {
  return {
    overallScore: score,
    technicalAccuracy: score,
    conceptualUnderstanding: score,
    completeness: score,
    problemSolving: score,
    communicationClarity: score,
    feedback: `Evaluated with score ${score}.`,
    strengths: score >= 70 ? ["Clear explanation"] : [],
    improvements: score < 70 ? ["Add more detail"] : [],
    keyConceptsDetected: ["core"],
    difficultyReason: `Adjusted based on score ${score}.`,
  };
}

function makeReportNarrative() {
  return {
    executiveSummary: "Test executive summary.",
    strongAreas: ["DSA"],
    weakAreas: ["Skipped topics"],
    communicationEvaluation: "Clear.",
    recommendations: ["Practice skipped questions."],
  };
}

function makeCompanyReportNarrative() {
  return {
    executiveSummary: "Company test summary.",
    technicalStrengths: ["DSA"],
    weaknesses: ["Skipped questions"],
    expectedPerformanceStandards: "Consistent performance across all rounds.",
    communicationEvaluation: "Clear and well-structured response.",
    recommendations: ["Answer all rounds."],
    suggestedTopics: ["Trees", "Graphs"],
  };
}

const TEST_DEVICE = {
  deviceName: "Test Browser on Windows",
  deviceType: "desktop",
  browser: "Chrome",
  os: "Windows",
  ipAddress: "127.0.0.1",
  userAgent: "TestAgent/1.0",
  deviceFingerprint: "fp-test-device-1",
};

describe("Batch 1 Critical Fixes (C1-C5)", () => {
  before(async () => {
    const uri = process.env.MONGODB_URI;
    assert.ok(uri, "MONGODB_URI must be set in backend/.env");
    await mongoose.connect(uri, { dbName: "prepora_test_b1", serverSelectionTimeoutMS: 10000 });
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

  // ---------------------------------------------------------------------------
  // C1: All AI calls before persisting; AI failure leaves question pending
  // ---------------------------------------------------------------------------
  it("C1a: interview AI failure on next-question leaves Q1 pending and retry succeeds", async () => {
    const user = await User.create({
      fullName: "C1 Interview User",
      email: `c1a.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    // Stub create interview (Q1)
    globalThis.fetch = async () => mockGroqJson(makeQuestionPayload(1, "DSA", "Hash Tables"));
    const created = await interviewService.createInterviewSession({
      userId: String(user._id),
      domains: ["DSA"],
      difficulty: "beginner",
      durationMinutes: 15,
      totalQuestions: 3,
    });

    // First attempt: eval succeeds, next-question FAILS with 500
    let call = 0;
    globalThis.fetch = async () => {
      call += 1;
      if (call === 1) return mockGroqJson(makeEvalPayload(80));
      return mockGroqJson({}, 500);
    };

    await assert.rejects(() =>
      interviewService.submitInterviewAnswer({
        userId: String(user._id),
        interviewId: created.interview.id,
        questionId: created.currentQuestion.id,
        answerText: "Hash tables map keys to buckets using a hash function with O(1) average lookup.",
        timeTakenSeconds: 30,
      })
    );

    // Q1 MUST still be pending and no answer persisted!
    const qAfterFail = await InterviewQuestion.findById(created.currentQuestion.id);
    const ansCount = await InterviewAnswer.countDocuments({ questionId: created.currentQuestion.id });
    const intAfterFail = await Interview.findById(created.interview.id);
    assert.equal(qAfterFail?.status, "pending", "Question must stay pending after AI failure");
    assert.equal(ansCount, 0, "Answer must NOT be persisted after AI failure");
    assert.equal(intAfterFail?.attemptedCount, 0, "Attempted count must stay 0");

    // Retry succeeds cleanly!
    call = 0;
    globalThis.fetch = async () => {
      call += 1;
      if (call === 1) return mockGroqJson(makeEvalPayload(80));
      return mockGroqJson(makeQuestionPayload(2, "DSA", "Binary Trees"));
    };

    const retry = await interviewService.submitInterviewAnswer({
      userId: String(user._id),
      interviewId: created.interview.id,
      questionId: created.currentQuestion.id,
      answerText: "Hash tables map keys to buckets using a hash function with O(1) average lookup.",
      timeTakenSeconds: 30,
    });
    assert.ok(retry.nextQuestion, "Retry should return nextQuestion");
    const qAfterRetry = await InterviewQuestion.findById(created.currentQuestion.id);
    assert.equal(qAfterRetry?.status, "answered");
  });

  it("C1b: recruiter AI failure on final report leaves last question pending and retry succeeds", async () => {
    const user = await User.create({
      fullName: "C1 Recruiter User",
      email: `c1b.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    globalThis.fetch = async () => mockGroqJson(makeQuestionPayload(1, "Technical", "Caching"));
    const created = await recruiterService.createCompanySession({
      userId: String(user._id),
      companySlug: "google",
      targetRole: "Software Engineer",
      experienceLevel: "fresher",
      difficulty: "beginner",
      durationMinutes: 15,
      selectedRounds: ["technical"],
      questionsPerRound: 1,
    });

    const detail = await recruiterService.getSessionDetail(String(user._id), created.session.id);
    assert.ok(detail.currentQuestion);

    // Eval succeeds, report narrative FAILS
    let call = 0;
    globalThis.fetch = async () => {
      call += 1;
      if (call === 1) return mockGroqJson(makeEvalPayload(75));
      return mockGroqJson({}, 500);
    };

    await assert.rejects(() =>
      recruiterService.submitCompanyAnswer({
        userId: String(user._id),
        sessionId: created.session.id,
        questionId: detail.currentQuestion!.id,
        answerText: "Caching reduces latency by storing frequently accessed data in fast memory.",
        timeTakenSeconds: 25,
      })
    );

    const qAfterFail = await InterviewQuestion.findById(detail.currentQuestion!.id);
    const reportCount = await CompanyInterviewReport.countDocuments({ sessionId: created.session.id });
    assert.equal(qAfterFail?.status, "pending", "Recruiter question must remain pending on report failure");
    assert.equal(reportCount, 0, "Report must not be persisted on failure");

    // Retry succeeds!
    call = 0;
    globalThis.fetch = async () => {
      call += 1;
      if (call === 1) return mockGroqJson(makeEvalPayload(75));
      return mockGroqJson(makeCompanyReportNarrative());
    };
    const res = await recruiterService.submitCompanyAnswer({
      userId: String(user._id),
      sessionId: created.session.id,
      questionId: detail.currentQuestion!.id,
      answerText: "Caching reduces latency by storing frequently accessed data in fast memory.",
      timeTakenSeconds: 25,
    });
    assert.equal(res.completed, true);
    assert.ok(res.report);
  });

  // ---------------------------------------------------------------------------
  // C2: User-entered self ratings stored separately; blend once; no stale zeros
  // ---------------------------------------------------------------------------
  it("C2a: rating only DSA=100 gives technical 100 and stays 100 after recalculate", async () => {
    const user = await User.create({
      fullName: "C2 User A",
      email: `c2a.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    // Simulate legacy auto-zero self_check record that must NOT be reused as user ratings
    await SkillAssessment.create({
      userId: user._id,
      overallTechnicalScore: 0,
      evidenceSummary: {
        interviewReportsUsed: 0,
        companyReportsUsed: 0,
        hasResumeData: false,
        hasSelfRatings: false,
      },
      skills: [
        { category: "dbms", label: "DBMS & SQL", score: 0, evidenceCount: 0, source: "self_check" },
      ],
      assessedAt: new Date(Date.now() - 60_000),
    });

    const first = await readinessService.recalculatePlacementReadiness(
      String(user._id),
      "skill_assessment",
      [{ category: "dsa", score: 100 }]
    );
    assert.equal(first.assessment.overallTechnicalScore, 100);
    const dbmsFirst = first.assessment.skills.find((s) => s.category === "dbms");
    assert.equal(dbmsFirst?.evidenceCount, 0);

    const second = await readinessService.recalculatePlacementReadiness(
      String(user._id),
      "manual_recalculate"
    );
    assert.equal(second.assessment.overallTechnicalScore, 100, "Must remain 100 after recalculate");
  });

  it("C2b: DSA evidence 90 + self 0 gives 68 and stays 68 after recalculate", async () => {
    const user = await User.create({
      fullName: "C2 User B",
      email: `c2b.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    const dummyInterview = await Interview.create({
      userId: user._id,
      title: "DSA Evidence",
      domains: ["DSA"],
      initialDifficulty: "intermediate",
      currentDifficulty: "intermediate",
      durationMinutes: 20,
      totalQuestions: 3,
      status: "completed",
      startedAt: new Date(),
      endsAt: new Date(),
      completedAt: new Date(),
    });

    await InterviewReport.create({
      interviewId: dummyInterview._id,
      userId: user._id,
      overallScore: 90,
      totalQuestions: 3,
      attemptedCount: 3,
      skippedCount: 0,
      durationUsedSeconds: 120,
      dimensionAverages: {
        technicalAccuracy: 90,
        conceptualUnderstanding: 90,
        completeness: 90,
        problemSolving: 90,
        communicationClarity: 90,
      },
      topicPerformance: [
        { domain: "DSA", averageScore: 90, questionsCount: 3, attemptedCount: 3, skippedCount: 0 },
      ],
      difficultyProgression: [],
      strongAreas: ["DSA"],
      weakAreas: [],
      communicationEvaluation: "Great.",
      executiveSummary: "Strong.",
      recommendations: [],
      generatedAt: new Date(),
    });

    const first = await readinessService.recalculatePlacementReadiness(
      String(user._id),
      "skill_assessment",
      [{ category: "dsa", score: 0 }]
    );
    const dsa1 = first.assessment.skills.find((s) => s.category === "dsa");
    assert.equal(dsa1?.score, 68, "90 * 0.75 + 0 * 0.25 = 67.5 -> 68");

    const second = await readinessService.recalculatePlacementReadiness(
      String(user._id),
      "manual_recalculate"
    );
    const dsa2 = second.assessment.skills.find((s) => s.category === "dsa");
    assert.equal(dsa2?.score, 68, "Must stay 68 after recalculate (blended once, never double-blended)");
  });

  // ---------------------------------------------------------------------------
  // C3: Skipped and unanswered questions count as 0 in overallScore
  // ---------------------------------------------------------------------------
  it("C3: one 95 and three skips scores 24/100 (does not pass)", async () => {
    const user = await User.create({
      fullName: "C3 User",
      email: `c3.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    const company = await CompanyProfile.findOne({ slug: "google" });
    assert.ok(company);

    globalThis.fetch = async () => mockGroqJson(makeQuestionPayload(1, "Technical", "Graphs"));
    const created = await recruiterService.createCompanySession({
      userId: String(user._id),
      companySlug: "google",
      targetRole: "Software Engineer",
      experienceLevel: "fresher",
      difficulty: "beginner",
      durationMinutes: 20,
      selectedRounds: ["technical"],
      questionsPerRound: 4,
    });

    // Q1 answered with 95
    let detail = await recruiterService.getSessionDetail(String(user._id), created.session.id);
    let call = 0;
    globalThis.fetch = async () => {
      call += 1;
      return call === 1
        ? mockGroqJson(makeEvalPayload(95))
        : mockGroqJson(makeQuestionPayload(2, "Technical", "DP"));
    };
    await recruiterService.submitCompanyAnswer({
      userId: String(user._id),
      sessionId: created.session.id,
      questionId: detail.currentQuestion!.id,
      answerText: "Comprehensive graph traversal explanation covering BFS, DFS, and complexity.",
      timeTakenSeconds: 40,
    });

    // Q2, Q3, Q4 skipped
    for (let i = 2; i <= 4; i++) {
      detail = await recruiterService.getSessionDetail(String(user._id), created.session.id);
      globalThis.fetch = async () =>
        i < 4
          ? mockGroqJson(makeQuestionPayload(i + 1, "Technical", `Topic-${i + 1}`))
          : mockGroqJson(makeCompanyReportNarrative());
      await recruiterService.skipCompanyQuestion({
        userId: String(user._id),
        sessionId: created.session.id,
        questionId: detail.currentQuestion!.id,
        timeTakenSeconds: 5,
      });
    }

    const report = await CompanyInterviewReport.findOne({ sessionId: created.session.id });
    assert.ok(report);
    assert.equal(report.overallScore, Math.round(95 / 4), "1×95 + 3×0 over 4 = 24");
    assert.ok(report.overallScore < report.passingThreshold, "Must NOT pass benchmark");
    assert.equal(report.dimensionAverages.technicalAccuracy, 95, "Dimensions stay on answered questions");
    const sess = await CompanyInterviewSession.findById(created.session.id);
    assert.equal(sess?.overallScore, 24);
  });

  // ---------------------------------------------------------------------------
  // C4: Atomic failedLoginAttempts & lockUntil under parallel attacks
  // ---------------------------------------------------------------------------
  it("C4: 12 parallel wrong logins end locked with max 5 attempts", async () => {
    const email = `c4.${Date.now()}@example.com`;
    const user = await User.create({
      fullName: "C4 Lockout User",
      email,
      passwordHash: await hashPassword("Correct!Pass#2026"),
      role: "student",
      isEmailVerified: true,
    });

    const results = await Promise.allSettled(
      Array.from({ length: 12 }, () =>
        authService.loginUser({ email, password: "Wrong!Password#999" }, TEST_DEVICE)
      )
    );

    const lockedCount = results.filter(
      (r) => r.status === "rejected" && (r.reason as { code?: string })?.code === "ACCOUNT_LOCKED"
    ).length;

    const refreshed = await User.findById(user._id);
    assert.ok(refreshed?.lockUntil && refreshed.lockUntil.getTime() > Date.now(), "Account must be locked");
    assert.equal(refreshed?.failedLoginAttempts, 5, "failedLoginAttempts must not exceed AUTH_MAX_FAILED_ATTEMPTS");
    assert.ok(lockedCount >= 8, `Expected at least 8 locked responses (got ${lockedCount})`);
  });

  // ---------------------------------------------------------------------------
  // C5: Non-admin cannot grant/assign permissions they lack or edit own role
  // ---------------------------------------------------------------------------
  it("C5: non-admin privilege escalation returns 403; administrator still works", async () => {
    const adminRole = await Role.findOne({ name: "administrator" });
    const mentorRole = await Role.findOne({ name: "mentor" });
    assert.ok(adminRole && mentorRole);

    const limitedRole = await Role.create({
      name: "sub_manager",
      displayName: "Sub Manager",
      description: "Limited custom role",
      hierarchyLevel: 60,
      isSystem: false,
      isActive: true,
    });
    const roleManagePerm = await Permission.findOne({ key: "role:manage" });
    const userReadPerm = await Permission.findOne({ key: "user:read" });
    assert.ok(roleManagePerm && userReadPerm);
    await RolePermission.insertMany([
      { roleId: limitedRole._id, permissionId: roleManagePerm._id },
      { roleId: limitedRole._id, permissionId: userReadPerm._id },
    ]);

    const subManager = await User.create({
      fullName: "Sub Manager",
      email: `c5.sub.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "sub_manager",
      roleId: limitedRole._id,
      isEmailVerified: true,
    });

    const target = await User.create({
      fullName: "Target Student",
      email: `c5.target.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "student",
      isEmailVerified: true,
    });

    const superAdmin = await User.create({
      fullName: "Super Admin",
      email: `c5.admin.${Date.now()}@example.com`,
      passwordHash: await hashPassword("Pass!word123"),
      role: "administrator",
      roleId: adminRole._id,
      isEmailVerified: true,
    });

    // Non-admin tries to create role granting permission they do NOT hold -> 403
    await assert.rejects(
      () =>
        rbacService.createCustomRole({
          actor: subManager,
          actorHierarchy: 60,
          name: "bad_role",
          displayName: "Bad Role",
          description: "",
          hierarchyLevel: 20,
          permissionKeys: ["platform:manage"],
        }),
      (err: unknown) => (err as { statusCode?: number }).statusCode === 403
    );

    // Non-admin tries to edit their own role -> 403
    await assert.rejects(
      () =>
        rbacService.syncRolePermissions({
          actor: subManager,
          actorHierarchy: 60,
          roleId: String(limitedRole._id),
          permissionKeys: ["user:read"],
        }),
      (err: unknown) => (err as { statusCode?: number }).statusCode === 403
    );

    // Non-admin tries to assign a role (mentor) containing permissions they do NOT hold -> 403
    await assert.rejects(
      () =>
        rbacService.assignUserRole({
          actor: subManager,
          actorHierarchy: 60,
          targetUserId: String(target._id),
          roleName: "mentor",
        }),
      (err: unknown) => (err as { statusCode?: number }).statusCode === 403
    );

    // Administrator still works cleanly!
    const createdByAdmin = await rbacService.createCustomRole({
      actor: superAdmin,
      actorHierarchy: 100,
      name: "qa_lead",
      displayName: "QA Lead",
      description: "Created by admin",
      hierarchyLevel: 40,
      permissionKeys: ["user:read", "audit:read"],
    });
    assert.equal(createdByAdmin.name, "qa_lead");

    const assignedByAdmin = await rbacService.assignUserRole({
      actor: superAdmin,
      actorHierarchy: 100,
      targetUserId: String(target._id),
      roleName: "mentor",
    });
    assert.equal(assignedByAdmin.newRole, "mentor");
  });
});
