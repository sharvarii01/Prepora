import mongoose from "mongoose";
import {
  CompanyInterviewReport,
  CompanyInterviewSession,
  CompanyProfile,
  EXPERIENCE_LEVELS,
  INTERVIEW_ROUND_TYPES,
  Interview,
  InterviewAnswer,
  InterviewConfiguration,
  InterviewQuestion,
  ROUND_LABELS,
  SUPPORTED_RECRUITER_ROLES,
  type ExperienceLevel,
  type IAnswerEvaluation,
  type ICompanyInterviewReport,
  type ICompanyInterviewSession,
  type ICompanyProfile,
  type IDimensionAverages,
  type IInterviewAnswer,
  type IInterviewQuestion,
  type IRoundPerformance,
  type InterviewDifficulty,
  type InterviewRoundType,
} from "../models";
import { ApiError } from "../utils/ApiError";
import { isDuplicateQuestion, isRepeatedAnswer } from "../utils/text-similarity";
import { aiService } from "./ai";
import { recalculatePlacementReadiness } from "./readiness.service";
import type { ConversationHistoryEntry } from "./ai/prompts/interview.prompts";
import { computeNextDifficulty } from "./interview-ai.service";
import {
  evaluateCompanyAnswer,
  generateCompanyQuestion,
  generateCompanyReportNarrative,
} from "./recruiter-ai.service";

const SIMULATION_DISCLAIMER =
  "This report is AI-generated simulation feedback based on a configurable interview profile. It does not represent an official hiring standard or decision from any company.";

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return Math.round(nums.reduce((s, n) => s + n, 0) / nums.length);
}

function countTrailingFollowUps(questions: IInterviewQuestion[]): number {
  let count = 0;
  for (let i = questions.length - 1; i >= 0; i--) {
    if (questions[i].isFollowUp) count += 1;
    else break;
  }
  return count;
}

async function generateUniqueCompanyQuestion(
  params: Parameters<typeof generateCompanyQuestion>[0],
  priorQuestions: Array<{ questionText: string; concept: string }>
) {
  const extraConcepts = [...params.coveredConcepts];
  for (let attempt = 0; attempt < 3; attempt++) {
    const candidate = await generateCompanyQuestion({
      ...params,
      coveredConcepts: extraConcepts,
    });
    if (!isDuplicateQuestion(candidate.questionText, candidate.concept, priorQuestions)) {
      return candidate;
    }
    if (!extraConcepts.includes(candidate.concept)) {
      extraConcepts.push(candidate.concept);
    }
  }
  throw ApiError.serviceUnavailable(
    "Unable to generate a unique non-duplicate question right now. Please retry.",
    "DUPLICATE_QUESTION_GENERATED"
  );
}

function resolveRoundForQuestion(
  rounds: ICompanyInterviewSession["rounds"],
  questionNumber: number
): { roundIndex: number; roundType: InterviewRoundType } {
  let cursor = 0;
  for (let i = 0; i < rounds.length; i++) {
    cursor += rounds[i].questionCount;
    if (questionNumber <= cursor) {
      return { roundIndex: i, roundType: rounds[i].roundType };
    }
  }
  const lastIdx = Math.max(0, rounds.length - 1);
  return { roundIndex: lastIdx, roundType: rounds[lastIdx]?.roundType ?? "technical" };
}

function serializeCompany(c: ICompanyProfile) {
  return {
    id: String(c._id),
    slug: c.slug,
    name: c.name,
    shortCode: c.shortCode,
    brandAccent: c.brandAccent,
    category: c.category,
    tagline: c.tagline,
    description: c.description,
    styleGuide: c.styleGuide,
    defaultRounds: c.defaultRounds,
    supportedRoles: c.supportedRoles,
    performanceStandards: c.performanceStandards,
    isConfigurable: c.isConfigurable,
  };
}

function serializeSession(s: ICompanyInterviewSession) {
  return {
    id: String(s._id),
    interviewId: String(s.interviewId),
    configurationId: String(s.configurationId),
    companySlug: s.companySlug,
    companyName: s.companyName,
    companyCategory: s.companyCategory,
    targetRole: s.targetRole,
    experienceLevel: s.experienceLevel,
    initialDifficulty: s.initialDifficulty,
    currentDifficulty: s.currentDifficulty,
    durationMinutes: s.durationMinutes,
    totalQuestions: s.totalQuestions,
    questionsPerRound: s.questionsPerRound,
    rounds: s.rounds,
    currentRoundIndex: s.currentRoundIndex,
    attemptNumber: s.attemptNumber,
    status: s.status,
    overallScore: s.overallScore,
    startedAt: s.startedAt.toISOString(),
    endsAt: s.endsAt.toISOString(),
    completedAt: s.completedAt ? s.completedAt.toISOString() : null,
    createdAt: s.createdAt.toISOString(),
  };
}

function serializeQuestion(q: IInterviewQuestion) {
  return {
    id: String(q._id),
    questionNumber: q.questionNumber,
    domain: q.domain,
    roundType: q.roundType,
    concept: q.concept,
    difficulty: q.difficulty,
    questionText: q.questionText,
    isFollowUp: q.isFollowUp,
    status: q.status,
    askedAt: q.askedAt.toISOString(),
    answeredAt: q.answeredAt ? q.answeredAt.toISOString() : null,
  };
}

function serializeAnswer(a: IInterviewAnswer) {
  return {
    id: String(a._id),
    questionId: String(a.questionId),
    answerText: a.answerText,
    isSkipped: a.isSkipped,
    timeTakenSeconds: a.timeTakenSeconds,
    evaluation: a.evaluation,
    createdAt: a.createdAt.toISOString(),
  };
}

function serializeReport(r: ICompanyInterviewReport) {
  return {
    id: String(r._id),
    sessionId: String(r.sessionId),
    companySlug: r.companySlug,
    companyName: r.companyName,
    targetRole: r.targetRole,
    experienceLevel: r.experienceLevel,
    overallScore: r.overallScore,
    passingThreshold: r.passingThreshold,
    strongThreshold: r.strongThreshold,
    totalQuestions: r.totalQuestions,
    attemptedCount: r.attemptedCount,
    skippedCount: r.skippedCount,
    durationUsedSeconds: r.durationUsedSeconds,
    roundPerformance: r.roundPerformance,
    dimensionAverages: r.dimensionAverages,
    difficultyProgression: r.difficultyProgression,
    technicalStrengths: r.technicalStrengths,
    weaknesses: r.weaknesses,
    expectedPerformanceStandards: r.expectedPerformanceStandards,
    recommendations: r.recommendations,
    suggestedTopics: r.suggestedTopics,
    executiveSummary: r.executiveSummary,
    communicationEvaluation: r.communicationEvaluation,
    simulationDisclaimer: r.simulationDisclaimer,
    generatedAt: r.generatedAt.toISOString(),
  };
}

async function buildHistory(
  interviewId: mongoose.Types.ObjectId,
  pendingEntry?: ConversationHistoryEntry
): Promise<ConversationHistoryEntry[]> {
  const [questions, answers] = await Promise.all([
    InterviewQuestion.find({ interviewId }).sort({ questionNumber: 1 }),
    InterviewAnswer.find({ interviewId }),
  ]);
  const ansMap = new Map(answers.map((a) => [String(a.questionId), a]));
  const history = questions
    .filter((q) => q.status !== "pending")
    .map((q) => {
      const a = ansMap.get(String(q._id));
      return {
        questionNumber: q.questionNumber,
        domain: q.domain,
        concept: q.concept,
        difficulty: q.difficulty,
        questionText: q.questionText,
        answerText: a?.answerText ?? "",
        isSkipped: a?.isSkipped ?? q.status === "skipped",
        overallScore: a?.evaluation?.overallScore ?? null,
      };
    });
  if (pendingEntry) history.push(pendingEntry);
  return history;
}

interface PendingCompanyAnswer {
  questionId: mongoose.Types.ObjectId;
  answerText: string;
  isSkipped: boolean;
  evaluation: IAnswerEvaluation | null;
}

interface CompanyReportComputation {
  overallScore: number;
  attemptedCount: number;
  skippedCount: number;
  durationUsedSeconds: number;
  dimensionAverages: IDimensionAverages;
  roundPerformance: IRoundPerformance[];
  narrative: Awaited<ReturnType<typeof generateCompanyReportNarrative>>;
  now: Date;
}

async function computeCompanyReportData(
  session: ICompanyInterviewSession,
  company: ICompanyProfile,
  pending?: PendingCompanyAnswer
): Promise<CompanyReportComputation> {
  const [questions, existingAnswers] = await Promise.all([
    InterviewQuestion.find({ interviewId: session.interviewId }).sort({ questionNumber: 1 }),
    InterviewAnswer.find({ interviewId: session.interviewId }),
  ]);

  const ansMap = new Map<
    string,
    { answerText: string; isSkipped: boolean; evaluation: IAnswerEvaluation | null }
  >(
    existingAnswers.map((a) => [
      String(a.questionId),
      { answerText: a.answerText, isSkipped: a.isSkipped, evaluation: a.evaluation },
    ])
  );
  if (pending) {
    ansMap.set(String(pending.questionId), {
      answerText: pending.answerText,
      isSkipped: pending.isSkipped,
      evaluation: pending.evaluation,
    });
  }

  const allEntries = Array.from(ansMap.values());
  const evaluated = allEntries.filter((a) => !a.isSkipped && a.evaluation);

  // Dimension averages cover answered questions only
  const dimensionAverages: IDimensionAverages = {
    technicalAccuracy: avg(evaluated.map((a) => a.evaluation!.technicalAccuracy)),
    conceptualUnderstanding: avg(evaluated.map((a) => a.evaluation!.conceptualUnderstanding)),
    completeness: avg(evaluated.map((a) => a.evaluation!.completeness)),
    problemSolving: avg(evaluated.map((a) => a.evaluation!.problemSolving)),
    communicationClarity: avg(evaluated.map((a) => a.evaluation!.communicationClarity)),
  };

  // Skipped AND unanswered questions count as 0 in overallScore
  const totalSlots = Math.max(session.totalQuestions, questions.length);
  const overallScore =
    totalSlots > 0
      ? Math.round(
          evaluated.reduce((sum, a) => sum + a.evaluation!.overallScore, 0) / totalSlots
        )
      : 0;
  const attemptedCount = evaluated.length;
  const skippedCount = allEntries.filter((a) => a.isSkipped).length;
  const now = new Date();
  const durationUsedSeconds = Math.max(
    1,
    Math.floor((now.getTime() - session.startedAt.getTime()) / 1000)
  );

  // Round-wise aggregation (skipped/unanswered count as 0 for round avg too)
  const roundPerformance: IRoundPerformance[] = session.rounds.map((r) => {
    const rQs = questions.filter((q) => q.roundType === r.roundType);
    let rScoreSum = 0;
    let rAttempted = 0;
    let rSkipped = 0;

    for (const q of rQs) {
      const a = ansMap.get(String(q._id));
      if (a && !a.isSkipped && a.evaluation) {
        rAttempted += 1;
        rScoreSum += a.evaluation.overallScore;
      } else if (a?.isSkipped || q.status === "skipped") {
        rSkipped += 1;
      }
    }

    const rTotal = Math.max(r.questionCount, rQs.length);
    return {
      roundType: r.roundType,
      label: r.label,
      averageScore: rTotal > 0 ? Math.round(rScoreSum / rTotal) : 0,
      questionsCount: rQs.length,
      attemptedCount: rAttempted,
      skippedCount: rSkipped,
    };
  });

  const roundSummary = roundPerformance
    .map((r) => `- ${r.label}: ${r.averageScore}/100 (${r.attemptedCount} attempted, ${r.skippedCount} skipped)`)
    .join("\n");

  const qaTranscript = questions
    .map((q) => {
      const a = ansMap.get(String(q._id));
      if (!a) return `Q${q.questionNumber} [${q.domain}]: Unanswered (counts as 0)`;
      if (a.isSkipped) return `Q${q.questionNumber} [${q.domain}]: SKIPPED (counts as 0)`;
      return `Q${q.questionNumber} [${q.domain} | ${q.difficulty}]: ${q.questionText}\nAnswer (${a.evaluation?.overallScore ?? 0}/100): ${a.answerText.slice(0, 450)}`;
    })
    .join("\n\n");

  const narrative =
    attemptedCount > 0
      ? await generateCompanyReportNarrative({
          company,
          targetRole: session.targetRole,
          experienceLevel: session.experienceLevel,
          overallScore,
          attemptedCount,
          skippedCount,
          totalQuestions: totalSlots,
          roundSummary,
          dimensionAverages: { ...dimensionAverages },
          qaTranscript,
        })
      : {
          executiveSummary:
            "This simulation ended before any responses were submitted for evaluation. Complete at least one round question to generate detailed company-style simulation feedback.",
          technicalStrengths: [],
          weaknesses: session.rounds.map((r) => `${r.label} (no evaluated answers)`),
          expectedPerformanceStandards: company.performanceStandards.rubricNote,
          communicationEvaluation: "No responses were submitted for communication evaluation.",
          recommendations: [
            "Retry the simulation and answer at least one question per round.",
            "Structure responses clearly with context, approach, and trade-offs.",
          ],
          suggestedTopics: company.styleGuide.emphasisAreas,
        };

  return {
    overallScore,
    attemptedCount,
    skippedCount,
    durationUsedSeconds,
    dimensionAverages,
    roundPerformance,
    narrative,
    now,
  };
}

async function finalizeCompanyReport(
  session: ICompanyInterviewSession,
  company: ICompanyProfile,
  precomputed?: CompanyReportComputation
): Promise<ICompanyInterviewReport> {
  const existing = await CompanyInterviewReport.findOne({ sessionId: session._id });
  if (existing) return existing;

  const interview = await Interview.findById(session.interviewId);
  if (!interview) throw ApiError.notFound("Shared interview record missing.");

  const data = precomputed ?? (await computeCompanyReportData(session, company));

  interview.status = "completed";
  interview.completedAt = data.now;
  interview.attemptedCount = data.attemptedCount;
  interview.skippedCount = data.skippedCount;
  await interview.save();

  session.status = "completed";
  session.completedAt = data.now;
  session.overallScore = data.overallScore;
  for (const r of session.rounds) {
    if (r.attemptedCount + r.skippedCount >= r.questionCount) {
      r.status = "completed";
    }
  }
  await session.save();

  const createdReport = await CompanyInterviewReport.create({
    sessionId: session._id,
    interviewId: interview._id,
    userId: session.userId,
    companySlug: company.slug,
    companyName: company.name,
    targetRole: session.targetRole,
    experienceLevel: session.experienceLevel,
    overallScore: data.overallScore,
    passingThreshold: company.performanceStandards.passingThreshold,
    strongThreshold: company.performanceStandards.strongThreshold,
    totalQuestions: session.totalQuestions,
    attemptedCount: data.attemptedCount,
    skippedCount: data.skippedCount,
    repeatedAnswerCount: interview.repeatedAnswerAttempts?.length ?? 0,
    durationUsedSeconds: data.durationUsedSeconds,
    roundPerformance: data.roundPerformance,
    dimensionAverages: data.dimensionAverages,
    difficultyProgression: interview.difficultyProgression,
    technicalStrengths: data.narrative.technicalStrengths,
    weaknesses: data.narrative.weaknesses,
    expectedPerformanceStandards: data.narrative.expectedPerformanceStandards,
    recommendations: data.narrative.recommendations,
    suggestedTopics: data.narrative.suggestedTopics,
    executiveSummary: data.narrative.executiveSummary,
    communicationEvaluation: data.narrative.communicationEvaluation,
    simulationDisclaimer: SIMULATION_DISCLAIMER,
    generatedAt: data.now,
  });

  // M4: Refresh placement readiness best-effort without failing the simulation report
  try {
    await recalculatePlacementReadiness(String(session.userId), "simulation_completed");
  } catch (err) {
    console.error("[READINESS] Post-simulation recalculation failed:", err);
  }

  return createdReport;
}

export async function getCatalog() {
  const companies = await CompanyProfile.find({ isActive: true }).sort({ category: 1, name: 1 });
  const ai = aiService.getStatus();

  return {
    companies: companies.map(serializeCompany),
    supportedRoles: [...SUPPORTED_RECRUITER_ROLES],
    experienceLevels: [...EXPERIENCE_LEVELS],
    rounds: INTERVIEW_ROUND_TYPES.map((type) => ({
      type,
      label: ROUND_LABELS[type],
    })),
    ai: {
      provider: ai.provider,
      model: ai.model,
      configured: ai.configured,
    },
    disclaimer: SIMULATION_DISCLAIMER,
  };
}

export async function createCompanySession(params: {
  userId: string;
  companySlug: string;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  difficulty: InterviewDifficulty;
  durationMinutes: number;
  selectedRounds: InterviewRoundType[];
  questionsPerRound: number;
}) {
  const company = await CompanyProfile.findOne({ slug: params.companySlug, isActive: true });
  if (!company) {
    throw ApiError.notFound(`Company profile '${params.companySlug}' not found.`, "COMPANY_NOT_FOUND");
  }

  // Deduplicate selected rounds while preserving order
  const uniqueRounds = Array.from(new Set(params.selectedRounds));
  const totalQuestions = uniqueRounds.length * params.questionsPerRound;
  const firstRound = uniqueRounds[0];

  // Generate opening question FIRST so AI misconfiguration never leaves orphan DB records
  const firstQ = await generateCompanyQuestion({
    company,
    targetRole: params.targetRole,
    experienceLevel: params.experienceLevel,
    roundType: firstRound,
    targetDifficulty: params.difficulty,
    questionNumber: 1,
    totalQuestions,
    coveredConcepts: [],
    history: [],
    shouldFollowUp: false,
  });

  const priorAttempts = await CompanyInterviewSession.countDocuments({
    userId: params.userId,
    companySlug: company.slug,
    targetRole: params.targetRole,
  });

  const startedAt = new Date();
  const endsAt = new Date(startedAt.getTime() + params.durationMinutes * 60_000);

  const configuration = await InterviewConfiguration.create({
    userId: params.userId,
    companyId: company._id,
    companySlug: company.slug,
    companyName: company.name,
    targetRole: params.targetRole,
    experienceLevel: params.experienceLevel,
    difficulty: params.difficulty,
    durationMinutes: params.durationMinutes,
    selectedRounds: uniqueRounds,
    questionsPerRound: params.questionsPerRound,
  });

  // Reuse Task 1 shared Interview engine document
  const interview = await Interview.create({
    userId: params.userId,
    title: `${company.name} · ${params.targetRole} Simulation`,
    domains: uniqueRounds.map((r) => ROUND_LABELS[r]),
    initialDifficulty: params.difficulty,
    currentDifficulty: params.difficulty,
    durationMinutes: params.durationMinutes,
    totalQuestions,
    status: "in_progress",
    currentQuestionNumber: 1,
    coveredConcepts: [firstQ.concept],
    difficultyProgression: [
      {
        questionNumber: 1,
        difficulty: params.difficulty,
        score: null,
        reason: `Initial difficulty for ${company.name} ${ROUND_LABELS[firstRound]}.`,
      },
    ],
    startedAt,
    endsAt,
  });

  await InterviewQuestion.create({
    interviewId: interview._id,
    userId: params.userId,
    questionNumber: 1,
    domain: firstQ.domain,
    roundType: firstRound,
    concept: firstQ.concept,
    difficulty: firstQ.difficulty,
    questionText: firstQ.questionText,
    isFollowUp: false,
    expectedKeyPoints: firstQ.expectedKeyPoints,
    status: "pending",
    askedAt: startedAt,
  });

  const session = await CompanyInterviewSession.create({
    userId: params.userId,
    interviewId: interview._id,
    companyId: company._id,
    configurationId: configuration._id,
    companySlug: company.slug,
    companyName: company.name,
    companyCategory: company.category,
    targetRole: params.targetRole,
    experienceLevel: params.experienceLevel,
    initialDifficulty: params.difficulty,
    currentDifficulty: params.difficulty,
    durationMinutes: params.durationMinutes,
    totalQuestions,
    questionsPerRound: params.questionsPerRound,
    rounds: uniqueRounds.map((r, idx) => ({
      roundType: r,
      label: ROUND_LABELS[r],
      questionCount: params.questionsPerRound,
      attemptedCount: 0,
      skippedCount: 0,
      status: idx === 0 ? "in_progress" : "pending",
    })),
    currentRoundIndex: 0,
    attemptNumber: priorAttempts + 1,
    status: "in_progress",
    startedAt,
    endsAt,
  });

  return {
    session: serializeSession(session),
    company: serializeCompany(company),
  };
}

export async function listUserSessions(userId: string) {
  const sessions = await CompanyInterviewSession.find({ userId })
    .sort({ createdAt: -1 })
    .limit(50);

  const completedScores = sessions
    .filter((s) => s.status === "completed" && s.overallScore !== null)
    .map((s) => s.overallScore!);

  return {
    sessions: sessions.map(serializeSession),
    stats: {
      totalAttempts: sessions.length,
      completedCount: sessions.filter((s) => s.status === "completed").length,
      averageScore: avg(completedScores),
      companiesPracticed: new Set(sessions.map((s) => s.companySlug)).size,
    },
  };
}

export async function getSessionDetail(userId: string, sessionId: string) {
  const session = await CompanyInterviewSession.findOne({ _id: sessionId, userId });
  if (!session) throw ApiError.notFound("Simulation session not found.", "SESSION_NOT_FOUND");

  const [company, interview, questions, answers, report] = await Promise.all([
    CompanyProfile.findById(session.companyId),
    Interview.findById(session.interviewId),
    InterviewQuestion.find({ interviewId: session.interviewId }).sort({ questionNumber: 1 }),
    InterviewAnswer.find({ interviewId: session.interviewId }),
    CompanyInterviewReport.findOne({ sessionId: session._id }),
  ]);

  const ansMap = new Map(answers.map((a) => [String(a.questionId), serializeAnswer(a)]));
  const timeline = questions.map((q) => ({
    question: serializeQuestion(q),
    answer: ansMap.get(String(q._id)) ?? null,
  }));
  const pending = questions.find((q) => q.status === "pending") ?? null;

  return {
    session: serializeSession(session),
    company: company ? serializeCompany(company) : null,
    difficultyProgression: interview?.difficultyProgression ?? [],
    currentQuestion: pending ? serializeQuestion(pending) : null,
    timeline,
    report: report ? serializeReport(report) : null,
  };
}

export async function submitCompanyAnswer(params: {
  userId: string;
  sessionId: string;
  questionId: string;
  answerText: string;
  timeTakenSeconds: number;
}) {
  const session = await CompanyInterviewSession.findOne({
    _id: params.sessionId,
    userId: params.userId,
  });
  if (!session) throw ApiError.notFound("Simulation session not found.", "SESSION_NOT_FOUND");
  if (session.status !== "in_progress") {
    throw ApiError.badRequest("This simulation has already ended.", undefined, "SESSION_ENDED");
  }

  const [company, interview, question] = await Promise.all([
    CompanyProfile.findById(session.companyId),
    Interview.findById(session.interviewId),
    InterviewQuestion.findOne({
      _id: params.questionId,
      interviewId: session.interviewId,
      userId: params.userId,
    }).select("+expectedKeyPoints"),
  ]);

  if (!company || !interview || !question) {
    throw ApiError.notFound("Simulation records not found.");
  }
  if (question.status !== "pending") {
    throw ApiError.conflict("This question has already been answered or skipped.");
  }

  const roundInfo = resolveRoundForQuestion(session.rounds, question.questionNumber);

  // M1: Reject repeated answers before calling AI; record attempt & keep question pending
  const [priorAnswers, priorQuestions] = await Promise.all([
    InterviewAnswer.find({ interviewId: interview._id, isSkipped: false }).select("answerText").lean(),
    InterviewQuestion.find({ interviewId: interview._id }).sort({ questionNumber: 1 }),
  ]);
  if (isRepeatedAnswer(params.answerText, priorAnswers.map((a) => a.answerText))) {
    await Interview.updateOne(
      { _id: interview._id },
      { $push: { repeatedAnswerAttempts: { questionNumber: question.questionNumber, attemptedAt: new Date() } } }
    );
    throw ApiError.conflict(
      "Your answer repeats an earlier response in this session. Please provide a new, specific answer for this question.",
      "REPEATED_ANSWER"
    );
  }

  // 1. Do ALL AI calls (evaluation + next question OR report narrative) BEFORE persisting anything
  const evaluation = await evaluateCompanyAnswer({
    company,
    targetRole: session.targetRole,
    experienceLevel: session.experienceLevel,
    roundType: roundInfo.roundType,
    difficulty: question.difficulty,
    questionText: question.questionText,
    expectedKeyPoints: question.expectedKeyPoints,
    answerText: params.answerText,
    userId: params.userId,
  });

  const isFinal = question.questionNumber >= session.totalQuestions;
  let generatedNext: Awaited<ReturnType<typeof generateCompanyQuestion>> | null = null;
  let nextRoundInfo: { roundIndex: number; roundType: InterviewRoundType } | null = null;
  let precomputedReport: CompanyReportComputation | null = null;

  if (!isFinal) {
    const nextNumber = question.questionNumber + 1;
    nextRoundInfo = resolveRoundForQuestion(session.rounds, nextNumber);
    const sameRound = nextRoundInfo.roundIndex === roundInfo.roundIndex;
    const trailingFollowUps = countTrailingFollowUps(priorQuestions);
    const wantsFollowUp = evaluation.overallScore >= 80 || evaluation.overallScore < 50;
    const shouldFollowUp = sameRound && wantsFollowUp && trailingFollowUps < 2;
    const followUpKind: "deeper" | "foundational" | null = shouldFollowUp
      ? evaluation.overallScore >= 80
        ? "deeper"
        : "foundational"
      : null;

    const history = await buildHistory(interview._id as mongoose.Types.ObjectId, {
      questionNumber: question.questionNumber,
      domain: question.domain,
      concept: question.concept,
      difficulty: question.difficulty,
      questionText: question.questionText,
      answerText: params.answerText,
      isSkipped: false,
      overallScore: evaluation.overallScore,
    });
    generatedNext = await generateUniqueCompanyQuestion(
      {
        company,
        targetRole: session.targetRole,
        experienceLevel: session.experienceLevel,
        roundType: nextRoundInfo.roundType,
        targetDifficulty: evaluation.recommendedNextDifficulty,
        questionNumber: nextNumber,
        totalQuestions: session.totalQuestions,
        coveredConcepts: interview.coveredConcepts,
        history,
        shouldFollowUp,
        followUpKind,
        userId: params.userId,
      },
      priorQuestions.map((q) => ({ questionText: q.questionText, concept: q.concept }))
    );
  } else {
    precomputedReport = await computeCompanyReportData(session, company, {
      questionId: question._id as mongoose.Types.ObjectId,
      answerText: params.answerText,
      isSkipped: false,
      evaluation,
    });
  }

  // 2. Atomically claim pending question to guard against double submits
  const claimed = await InterviewQuestion.findOneAndUpdate(
    { _id: question._id, status: "pending" },
    { $set: { status: "answered", answeredAt: new Date() } },
    { new: true }
  );
  if (!claimed) {
    throw ApiError.conflict("This question has already been answered or skipped.");
  }

  let answer: IInterviewAnswer;
  try {
    answer = await InterviewAnswer.create({
      interviewId: interview._id,
      questionId: question._id,
      userId: params.userId,
      answerText: params.answerText,
      isSkipped: false,
      timeTakenSeconds: params.timeTakenSeconds,
      evaluation,
    });
  } catch (err) {
    if (typeof err === "object" && err !== null && (err as { code?: number }).code === 11000) {
      throw ApiError.conflict("This question has already been answered or skipped.");
    }
    throw err;
  }

  // Update shared Interview progression
  const step = interview.difficultyProgression.find(
    (s) => s.questionNumber === question.questionNumber
  );
  if (step) step.score = evaluation.overallScore;
  interview.attemptedCount += 1;
  interview.currentDifficulty = evaluation.recommendedNextDifficulty;

  // Update round progress on CompanyInterviewSession
  const roundObj = session.rounds[roundInfo.roundIndex];
  if (roundObj) {
    roundObj.attemptedCount += 1;
    if (roundObj.attemptedCount + roundObj.skippedCount >= roundObj.questionCount) {
      roundObj.status = "completed";
    }
  }
  session.currentDifficulty = evaluation.recommendedNextDifficulty;

  let nextQuestion = null;
  let report = null;

  if (!isFinal && generatedNext && nextRoundInfo) {
    const nextNumber = question.questionNumber + 1;
    const createdQ = await InterviewQuestion.create({
      interviewId: interview._id,
      userId: params.userId,
      questionNumber: nextNumber,
      domain: generatedNext.domain,
      roundType: nextRoundInfo.roundType,
      concept: generatedNext.concept,
      difficulty: generatedNext.difficulty,
      questionText: generatedNext.questionText,
      isFollowUp: generatedNext.isFollowUp,
      expectedKeyPoints: generatedNext.expectedKeyPoints,
      status: "pending",
      askedAt: new Date(),
    });

    interview.currentQuestionNumber = nextNumber;
    if (!interview.coveredConcepts.includes(generatedNext.concept)) {
      interview.coveredConcepts.push(generatedNext.concept);
    }
    interview.difficultyProgression.push({
      questionNumber: nextNumber,
      difficulty: generatedNext.difficulty,
      score: null,
      reason: evaluation.difficultyReason,
    });
    await interview.save();

    session.currentRoundIndex = nextRoundInfo.roundIndex;
    if (session.rounds[nextRoundInfo.roundIndex]) {
      session.rounds[nextRoundInfo.roundIndex].status = "in_progress";
    }
    await session.save();

    nextQuestion = serializeQuestion(createdQ);
  } else {
    await interview.save();
    await session.save();
    const generatedReport = await finalizeCompanyReport(
      session,
      company,
      precomputedReport ?? undefined
    );
    report = serializeReport(generatedReport);
  }

  return {
    session: serializeSession(session),
    evaluation,
    answer: serializeAnswer(answer),
    nextQuestion,
    completed: isFinal,
    report,
  };
}

export async function skipCompanyQuestion(params: {
  userId: string;
  sessionId: string;
  questionId: string;
  timeTakenSeconds: number;
}) {
  const session = await CompanyInterviewSession.findOne({
    _id: params.sessionId,
    userId: params.userId,
  });
  if (!session) throw ApiError.notFound("Simulation session not found.", "SESSION_NOT_FOUND");
  if (session.status !== "in_progress") {
    throw ApiError.badRequest("This simulation has already ended.");
  }

  const [company, interview, question] = await Promise.all([
    CompanyProfile.findById(session.companyId),
    Interview.findById(session.interviewId),
    InterviewQuestion.findOne({
      _id: params.questionId,
      interviewId: session.interviewId,
      userId: params.userId,
    }),
  ]);
  if (!company || !interview || !question) throw ApiError.notFound("Simulation records not found.");
  if (question.status !== "pending") {
    throw ApiError.conflict("Question has already been handled.");
  }

  const roundInfo = resolveRoundForQuestion(session.rounds, question.questionNumber);
  const { nextDifficulty, reason } = computeNextDifficulty(question.difficulty, null, true);

  const isFinal = question.questionNumber >= session.totalQuestions;
  let generatedNext: Awaited<ReturnType<typeof generateCompanyQuestion>> | null = null;
  let nextRoundInfo: { roundIndex: number; roundType: InterviewRoundType } | null = null;
  let precomputedReport: CompanyReportComputation | null = null;

  // 1. Do ALL AI calls BEFORE persisting anything
  if (!isFinal) {
    const nextNumber = question.questionNumber + 1;
    nextRoundInfo = resolveRoundForQuestion(session.rounds, nextNumber);
    const history = await buildHistory(interview._id as mongoose.Types.ObjectId, {
      questionNumber: question.questionNumber,
      domain: question.domain,
      concept: question.concept,
      difficulty: question.difficulty,
      questionText: question.questionText,
      answerText: "",
      isSkipped: true,
      overallScore: null,
    });

    const priorQuestions = await InterviewQuestion.find({ interviewId: interview._id })
      .select("questionText concept")
      .lean();

    generatedNext = await generateUniqueCompanyQuestion(
      {
        company,
        targetRole: session.targetRole,
        experienceLevel: session.experienceLevel,
        roundType: nextRoundInfo.roundType,
        targetDifficulty: nextDifficulty,
        questionNumber: nextNumber,
        totalQuestions: session.totalQuestions,
        coveredConcepts: interview.coveredConcepts,
        history,
        shouldFollowUp: false,
        userId: params.userId,
      },
      priorQuestions.map((q) => ({ questionText: q.questionText, concept: q.concept }))
    );
  } else {
    precomputedReport = await computeCompanyReportData(session, company, {
      questionId: question._id as mongoose.Types.ObjectId,
      answerText: "",
      isSkipped: true,
      evaluation: null,
    });
  }

  // 2. Atomically claim pending question to guard against double skip/submit races
  const claimed = await InterviewQuestion.findOneAndUpdate(
    { _id: question._id, status: "pending" },
    { $set: { status: "skipped", answeredAt: new Date() } },
    { new: true }
  );
  if (!claimed) {
    throw ApiError.conflict("Question has already been handled.");
  }

  try {
    await InterviewAnswer.create({
      interviewId: interview._id,
      questionId: question._id,
      userId: params.userId,
      answerText: "",
      isSkipped: true,
      timeTakenSeconds: params.timeTakenSeconds,
      evaluation: null,
    });
  } catch (err) {
    if (typeof err === "object" && err !== null && (err as { code?: number }).code === 11000) {
      throw ApiError.conflict("Question has already been handled.");
    }
    throw err;
  }

  interview.skippedCount += 1;
  interview.currentDifficulty = nextDifficulty;

  const roundObj = session.rounds[roundInfo.roundIndex];
  if (roundObj) {
    roundObj.skippedCount += 1;
    if (roundObj.attemptedCount + roundObj.skippedCount >= roundObj.questionCount) {
      roundObj.status = "completed";
    }
  }
  session.currentDifficulty = nextDifficulty;

  let nextQuestion = null;
  let report = null;

  if (!isFinal && generatedNext && nextRoundInfo) {
    const nextNumber = question.questionNumber + 1;
    const createdQ = await InterviewQuestion.create({
      interviewId: interview._id,
      userId: params.userId,
      questionNumber: nextNumber,
      domain: generatedNext.domain,
      roundType: nextRoundInfo.roundType,
      concept: generatedNext.concept,
      difficulty: generatedNext.difficulty,
      questionText: generatedNext.questionText,
      isFollowUp: false,
      expectedKeyPoints: generatedNext.expectedKeyPoints,
      status: "pending",
      askedAt: new Date(),
    });

    interview.currentQuestionNumber = nextNumber;
    if (!interview.coveredConcepts.includes(generatedNext.concept)) {
      interview.coveredConcepts.push(generatedNext.concept);
    }
    interview.difficultyProgression.push({
      questionNumber: nextNumber,
      difficulty: generatedNext.difficulty,
      score: null,
      reason,
    });
    await interview.save();

    session.currentRoundIndex = nextRoundInfo.roundIndex;
    if (session.rounds[nextRoundInfo.roundIndex]) {
      session.rounds[nextRoundInfo.roundIndex].status = "in_progress";
    }
    await session.save();

    nextQuestion = serializeQuestion(createdQ);
  } else {
    await interview.save();
    await session.save();
    const generatedReport = await finalizeCompanyReport(
      session,
      company,
      precomputedReport ?? undefined
    );
    report = serializeReport(generatedReport);
  }

  return {
    session: serializeSession(session),
    nextQuestion,
    completed: isFinal,
    report,
    reason,
  };
}

export async function endCompanySession(userId: string, sessionId: string) {
  const session = await CompanyInterviewSession.findOne({ _id: sessionId, userId });
  if (!session) throw ApiError.notFound("Simulation session not found.", "SESSION_NOT_FOUND");
  const company = await CompanyProfile.findById(session.companyId);
  if (!company) throw ApiError.notFound("Company profile not found.");

  const report = await finalizeCompanyReport(session, company);
  return { session: serializeSession(session), report: serializeReport(report) };
}

export async function retryCompanySession(userId: string, sessionId: string) {
  const previous = await CompanyInterviewSession.findOne({ _id: sessionId, userId });
  if (!previous) throw ApiError.notFound("Simulation session not found.", "SESSION_NOT_FOUND");

  const config = await InterviewConfiguration.findById(previous.configurationId);
  if (!config) throw ApiError.notFound("Previous configuration not found.");

  return createCompanySession({
    userId,
    companySlug: config.companySlug,
    targetRole: config.targetRole,
    experienceLevel: config.experienceLevel,
    difficulty: config.difficulty,
    durationMinutes: config.durationMinutes,
    selectedRounds: config.selectedRounds,
    questionsPerRound: config.questionsPerRound,
  });
}
