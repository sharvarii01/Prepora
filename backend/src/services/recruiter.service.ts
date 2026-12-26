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
import { aiService } from "./ai";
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

async function buildHistory(interviewId: mongoose.Types.ObjectId): Promise<ConversationHistoryEntry[]> {
  const [questions, answers] = await Promise.all([
    InterviewQuestion.find({ interviewId }).sort({ questionNumber: 1 }),
    InterviewAnswer.find({ interviewId }),
  ]);
  const ansMap = new Map(answers.map((a) => [String(a.questionId), a]));
  return questions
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
}

async function finalizeCompanyReport(
  session: ICompanyInterviewSession,
  company: ICompanyProfile
): Promise<ICompanyInterviewReport> {
  const existing = await CompanyInterviewReport.findOne({ sessionId: session._id });
  if (existing) return existing;

  const interview = await Interview.findById(session.interviewId);
  if (!interview) throw ApiError.notFound("Shared interview record missing.");

  const [questions, answers] = await Promise.all([
    InterviewQuestion.find({ interviewId: interview._id }).sort({ questionNumber: 1 }),
    InterviewAnswer.find({ interviewId: interview._id }),
  ]);
  const ansMap = new Map(answers.map((a) => [String(a.questionId), a]));
  const evaluated = answers.filter((a) => !a.isSkipped && a.evaluation);

  const dimensionAverages: IDimensionAverages = {
    technicalAccuracy: avg(evaluated.map((a) => a.evaluation!.technicalAccuracy)),
    conceptualUnderstanding: avg(evaluated.map((a) => a.evaluation!.conceptualUnderstanding)),
    completeness: avg(evaluated.map((a) => a.evaluation!.completeness)),
    problemSolving: avg(evaluated.map((a) => a.evaluation!.problemSolving)),
    communicationClarity: avg(evaluated.map((a) => a.evaluation!.communicationClarity)),
  };

  const overallScore = avg(evaluated.map((a) => a.evaluation!.overallScore));
  const attemptedCount = evaluated.length;
  const skippedCount = answers.filter((a) => a.isSkipped).length;
  const now = new Date();
  const durationUsedSeconds = Math.max(
    1,
    Math.floor((now.getTime() - session.startedAt.getTime()) / 1000)
  );

  // Round-wise aggregation
  const roundPerformance: IRoundPerformance[] = session.rounds.map((r) => {
    const rQs = questions.filter((q) => q.roundType === r.roundType);
    const rScores: number[] = [];
    let rAttempted = 0;
    let rSkipped = 0;

    for (const q of rQs) {
      const a = ansMap.get(String(q._id));
      if (a && !a.isSkipped && a.evaluation) {
        rAttempted += 1;
        rScores.push(a.evaluation.overallScore);
      } else if (a?.isSkipped || q.status === "skipped") {
        rSkipped += 1;
      }
    }

    return {
      roundType: r.roundType,
      label: r.label,
      averageScore: avg(rScores),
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
      if (!a) return `Q${q.questionNumber} [${q.domain}]: Unanswered`;
      if (a.isSkipped) return `Q${q.questionNumber} [${q.domain}]: SKIPPED`;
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
          totalQuestions: session.totalQuestions,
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

  interview.status = "completed";
  interview.completedAt = now;
  interview.attemptedCount = attemptedCount;
  interview.skippedCount = skippedCount;
  await interview.save();

  session.status = "completed";
  session.completedAt = now;
  session.overallScore = overallScore;
  for (const r of session.rounds) {
    if (r.attemptedCount + r.skippedCount >= r.questionCount) {
      r.status = "completed";
    }
  }
  await session.save();

  return CompanyInterviewReport.create({
    sessionId: session._id,
    interviewId: interview._id,
    userId: session.userId,
    companySlug: company.slug,
    companyName: company.name,
    targetRole: session.targetRole,
    experienceLevel: session.experienceLevel,
    overallScore,
    passingThreshold: company.performanceStandards.passingThreshold,
    strongThreshold: company.performanceStandards.strongThreshold,
    totalQuestions: session.totalQuestions,
    attemptedCount,
    skippedCount,
    durationUsedSeconds,
    roundPerformance,
    dimensionAverages,
    difficultyProgression: interview.difficultyProgression,
    technicalStrengths: narrative.technicalStrengths,
    weaknesses: narrative.weaknesses,
    expectedPerformanceStandards: narrative.expectedPerformanceStandards,
    recommendations: narrative.recommendations,
    suggestedTopics: narrative.suggestedTopics,
    executiveSummary: narrative.executiveSummary,
    communicationEvaluation: narrative.communicationEvaluation,
    simulationDisclaimer: SIMULATION_DISCLAIMER,
    generatedAt: now,
  });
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

  const evaluation = await evaluateCompanyAnswer({
    company,
    targetRole: session.targetRole,
    experienceLevel: session.experienceLevel,
    roundType: roundInfo.roundType,
    difficulty: question.difficulty,
    questionText: question.questionText,
    expectedKeyPoints: question.expectedKeyPoints,
    answerText: params.answerText,
  });

  const answer = await InterviewAnswer.create({
    interviewId: interview._id,
    questionId: question._id,
    userId: params.userId,
    answerText: params.answerText,
    isSkipped: false,
    timeTakenSeconds: params.timeTakenSeconds,
    evaluation,
  });

  question.status = "answered";
  question.answeredAt = new Date();
  await question.save();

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

  const isFinal = question.questionNumber >= session.totalQuestions;
  let nextQuestion = null;
  let report = null;

  if (!isFinal) {
    const nextNumber = question.questionNumber + 1;
    const nextRoundInfo = resolveRoundForQuestion(session.rounds, nextNumber);
    const sameRound = nextRoundInfo.roundIndex === roundInfo.roundIndex;
    const shouldFollowUp =
      sameRound && evaluation.overallScore >= 40 && evaluation.overallScore < 85 && !question.isFollowUp;

    const history = await buildHistory(interview._id as mongoose.Types.ObjectId);
    const generated = await generateCompanyQuestion({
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
    });

    const createdQ = await InterviewQuestion.create({
      interviewId: interview._id,
      userId: params.userId,
      questionNumber: nextNumber,
      domain: generated.domain,
      roundType: nextRoundInfo.roundType,
      concept: generated.concept,
      difficulty: generated.difficulty,
      questionText: generated.questionText,
      isFollowUp: generated.isFollowUp,
      expectedKeyPoints: generated.expectedKeyPoints,
      status: "pending",
      askedAt: new Date(),
    });

    interview.currentQuestionNumber = nextNumber;
    if (!interview.coveredConcepts.includes(generated.concept)) {
      interview.coveredConcepts.push(generated.concept);
    }
    interview.difficultyProgression.push({
      questionNumber: nextNumber,
      difficulty: generated.difficulty,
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
    const generatedReport = await finalizeCompanyReport(session, company);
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

  await InterviewAnswer.create({
    interviewId: interview._id,
    questionId: question._id,
    userId: params.userId,
    answerText: "",
    isSkipped: true,
    timeTakenSeconds: params.timeTakenSeconds,
    evaluation: null,
  });

  question.status = "skipped";
  question.answeredAt = new Date();
  await question.save();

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

  const isFinal = question.questionNumber >= session.totalQuestions;
  let nextQuestion = null;
  let report = null;

  if (!isFinal) {
    const nextNumber = question.questionNumber + 1;
    const nextRoundInfo = resolveRoundForQuestion(session.rounds, nextNumber);
    const history = await buildHistory(interview._id as mongoose.Types.ObjectId);

    const generated = await generateCompanyQuestion({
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
    });

    const createdQ = await InterviewQuestion.create({
      interviewId: interview._id,
      userId: params.userId,
      questionNumber: nextNumber,
      domain: generated.domain,
      roundType: nextRoundInfo.roundType,
      concept: generated.concept,
      difficulty: generated.difficulty,
      questionText: generated.questionText,
      isFollowUp: false,
      expectedKeyPoints: generated.expectedKeyPoints,
      status: "pending",
      askedAt: new Date(),
    });

    interview.currentQuestionNumber = nextNumber;
    if (!interview.coveredConcepts.includes(generated.concept)) {
      interview.coveredConcepts.push(generated.concept);
    }
    interview.difficultyProgression.push({
      questionNumber: nextNumber,
      difficulty: generated.difficulty,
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
    const generatedReport = await finalizeCompanyReport(session, company);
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
