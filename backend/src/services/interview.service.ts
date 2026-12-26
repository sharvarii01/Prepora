import mongoose from "mongoose";
import {
  Interview,
  InterviewAnswer,
  InterviewQuestion,
  InterviewReport,
  SUPPORTED_INTERVIEW_DOMAINS,
  type IAnswerEvaluation,
  type IDimensionAverages,
  type IInterview,
  type IInterviewAnswer,
  type IInterviewQuestion,
  type ITopicPerformance,
  type InterviewDifficulty,
} from "../models";
import { ApiError } from "../utils/ApiError";
import { isDuplicateQuestion, isRepeatedAnswer } from "../utils/text-similarity";
import { aiService } from "./ai";
import { recalculatePlacementReadiness } from "./readiness.service";
import type { ConversationHistoryEntry } from "./ai/prompts/interview.prompts";
import {
  computeNextDifficulty,
  evaluateCandidateAnswer,
  generateAdaptiveQuestion,
  generateReportNarrative,
} from "./interview-ai.service";

function pickNextDomain(domains: string[], questionNumber: number): string {
  return domains[(questionNumber - 1) % domains.length] ?? domains[0] ?? "DSA";
}

function countTrailingFollowUps(questions: IInterviewQuestion[]): number {
  let count = 0;
  for (let i = questions.length - 1; i >= 0; i--) {
    if (questions[i].isFollowUp) count += 1;
    else break;
  }
  return count;
}

async function generateUniqueAdaptiveQuestion(
  params: Parameters<typeof generateAdaptiveQuestion>[0],
  priorQuestions: Array<{ questionText: string; concept: string }>
) {
  const extraConcepts = [...params.coveredConcepts];
  for (let attempt = 0; attempt < 3; attempt++) {
    const candidate = await generateAdaptiveQuestion({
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

function serializeInterview(interview: IInterview) {
  return {
    id: String(interview._id),
    title: interview.title,
    domains: interview.domains,
    initialDifficulty: interview.initialDifficulty,
    currentDifficulty: interview.currentDifficulty,
    durationMinutes: interview.durationMinutes,
    totalQuestions: interview.totalQuestions,
    status: interview.status,
    currentQuestionNumber: interview.currentQuestionNumber,
    attemptedCount: interview.attemptedCount,
    skippedCount: interview.skippedCount,
    coveredConcepts: interview.coveredConcepts,
    difficultyProgression: interview.difficultyProgression,
    startedAt: interview.startedAt.toISOString(),
    endsAt: interview.endsAt.toISOString(),
    completedAt: interview.completedAt ? interview.completedAt.toISOString() : null,
    createdAt: interview.createdAt.toISOString(),
  };
}

function serializeQuestion(q: IInterviewQuestion) {
  return {
    id: String(q._id),
    questionNumber: q.questionNumber,
    domain: q.domain,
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

async function buildConversationHistory(
  interviewId: mongoose.Types.ObjectId,
  pendingEntry?: ConversationHistoryEntry
): Promise<ConversationHistoryEntry[]> {
  const [questions, answers] = await Promise.all([
    InterviewQuestion.find({ interviewId }).sort({ questionNumber: 1 }),
    InterviewAnswer.find({ interviewId }),
  ]);

  const answerByQuestionId = new Map(answers.map((a) => [String(a.questionId), a]));

  const history = questions
    .filter((q) => q.status !== "pending")
    .map((q) => {
      const ans = answerByQuestionId.get(String(q._id));
      return {
        questionNumber: q.questionNumber,
        domain: q.domain,
        concept: q.concept,
        difficulty: q.difficulty,
        questionText: q.questionText,
        answerText: ans?.answerText ?? "",
        isSkipped: ans?.isSkipped ?? q.status === "skipped",
        overallScore: ans?.evaluation?.overallScore ?? null,
      };
    });

  if (pendingEntry) {
    history.push(pendingEntry);
  }
  return history;
}

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.round(values.reduce((sum, n) => sum + n, 0) / values.length);
}

interface PendingReportAnswer {
  questionId: mongoose.Types.ObjectId;
  answerText: string;
  isSkipped: boolean;
  evaluation: IAnswerEvaluation | null;
}

interface ReportComputation {
  overallScore: number;
  attemptedCount: number;
  skippedCount: number;
  durationUsedSeconds: number;
  dimensionAverages: IDimensionAverages;
  topicPerformance: ITopicPerformance[];
  narrative: Awaited<ReturnType<typeof generateReportNarrative>>;
  now: Date;
}

async function computeInterviewReportData(
  interview: IInterview,
  pending?: PendingReportAnswer
): Promise<ReportComputation> {
  const [questions, existingAnswers] = await Promise.all([
    InterviewQuestion.find({ interviewId: interview._id }).sort({ questionNumber: 1 }),
    InterviewAnswer.find({ interviewId: interview._id }),
  ]);

  const answerByQ = new Map<
    string,
    { answerText: string; isSkipped: boolean; evaluation: IAnswerEvaluation | null }
  >(
    existingAnswers.map((a) => [
      String(a.questionId),
      { answerText: a.answerText, isSkipped: a.isSkipped, evaluation: a.evaluation },
    ])
  );
  if (pending) {
    answerByQ.set(String(pending.questionId), {
      answerText: pending.answerText,
      isSkipped: pending.isSkipped,
      evaluation: pending.evaluation,
    });
  }

  const allEntries = Array.from(answerByQ.values());
  const evaluatedAnswers = allEntries.filter((a) => !a.isSkipped && a.evaluation);

  // Dimension averages cover answered questions only
  const dimensionAverages: IDimensionAverages = {
    technicalAccuracy: avg(evaluatedAnswers.map((a) => a.evaluation!.technicalAccuracy)),
    conceptualUnderstanding: avg(evaluatedAnswers.map((a) => a.evaluation!.conceptualUnderstanding)),
    completeness: avg(evaluatedAnswers.map((a) => a.evaluation!.completeness)),
    problemSolving: avg(evaluatedAnswers.map((a) => a.evaluation!.problemSolving)),
    communicationClarity: avg(evaluatedAnswers.map((a) => a.evaluation!.communicationClarity)),
  };

  // Skipped AND unanswered questions count as 0 in overallScore
  const totalSlots = Math.max(interview.totalQuestions, questions.length);
  const overallScore =
    totalSlots > 0
      ? Math.round(
          evaluatedAnswers.reduce((sum, a) => sum + a.evaluation!.overallScore, 0) / totalSlots
        )
      : 0;

  const topicBuckets = new Map<
    string,
    { scores: number[]; questionsCount: number; attemptedCount: number; skippedCount: number }
  >();
  for (const q of questions) {
    const bucket = topicBuckets.get(q.domain) ?? {
      scores: [],
      questionsCount: 0,
      attemptedCount: 0,
      skippedCount: 0,
    };
    bucket.questionsCount += 1;
    const ans = answerByQ.get(String(q._id));
    if (ans && !ans.isSkipped && ans.evaluation) {
      bucket.attemptedCount += 1;
      bucket.scores.push(ans.evaluation.overallScore);
    } else if (ans?.isSkipped || q.status === "skipped") {
      bucket.skippedCount += 1;
    }
    topicBuckets.set(q.domain, bucket);
  }

  const topicPerformance: ITopicPerformance[] = Array.from(topicBuckets.entries()).map(
    ([domain, b]) => ({
      domain,
      averageScore: avg(b.scores),
      questionsCount: b.questionsCount,
      attemptedCount: b.attemptedCount,
      skippedCount: b.skippedCount,
    })
  );

  const attemptedCount = evaluatedAnswers.length;
  const skippedCount = allEntries.filter((a) => a.isSkipped).length;
  const now = new Date();
  const durationUsedSeconds = Math.max(
    1,
    Math.floor((now.getTime() - interview.startedAt.getTime()) / 1000)
  );

  const topicSummary = topicPerformance
    .map(
      (t) =>
        `- ${t.domain}: avg ${t.averageScore}/100 (${t.attemptedCount} attempted, ${t.skippedCount} skipped)`
    )
    .join("\n");

  const qaTranscript = questions
    .map((q) => {
      const ans = answerByQ.get(String(q._id));
      if (!ans) return `Q${q.questionNumber} [${q.domain} | ${q.difficulty}]: ${q.questionText} -> Unanswered (counts as 0)`;
      if (ans.isSkipped) return `Q${q.questionNumber} [${q.domain} | ${q.difficulty}]: ${q.questionText} -> SKIPPED (counts as 0)`;
      return `Q${q.questionNumber} [${q.domain} | ${q.difficulty}]: ${q.questionText}\nAnswer (score ${ans.evaluation?.overallScore ?? 0}/100): ${ans.answerText.slice(0, 500)}`;
    })
    .join("\n\n");

  const narrative =
    attemptedCount > 0
      ? await generateReportNarrative({
          domains: interview.domains,
          overallScore,
          attemptedCount,
          skippedCount,
          totalQuestions: totalSlots,
          dimensionAverages,
          topicSummary: topicSummary || "No topic scores recorded.",
          qaTranscript,
        })
      : {
          executiveSummary:
            "This interview ended before any answers were submitted for evaluation. Complete at least one question to generate an AI-backed performance analysis.",
          strongAreas: [],
          weakAreas: interview.domains.map((d) => `${d} (no evaluated responses recorded)`),
          communicationEvaluation: "No spoken or written responses were evaluated in this session.",
          recommendations: [
            "Retry the interview starting at Beginner difficulty and submit concise, structured answers.",
            "Focus on explaining core concepts step by step before tackling edge cases.",
          ],
        };

  return {
    overallScore,
    attemptedCount,
    skippedCount,
    durationUsedSeconds,
    dimensionAverages,
    topicPerformance,
    narrative,
    now,
  };
}

async function finalizeAndGenerateReport(
  interview: IInterview,
  precomputed?: ReportComputation
) {
  const existingReport = await InterviewReport.findOne({ interviewId: interview._id });
  if (existingReport) {
    return existingReport;
  }

  const data = precomputed ?? (await computeInterviewReportData(interview));

  interview.status = "completed";
  interview.completedAt = data.now;
  interview.attemptedCount = data.attemptedCount;
  interview.skippedCount = data.skippedCount;
  await interview.save();

  const report = await InterviewReport.create({
    interviewId: interview._id,
    userId: interview.userId,
    overallScore: data.overallScore,
    totalQuestions: interview.totalQuestions,
    attemptedCount: data.attemptedCount,
    skippedCount: data.skippedCount,
    repeatedAnswerCount: interview.repeatedAnswerAttempts?.length ?? 0,
    durationUsedSeconds: data.durationUsedSeconds,
    dimensionAverages: data.dimensionAverages,
    topicPerformance: data.topicPerformance,
    difficultyProgression: interview.difficultyProgression,
    strongAreas: data.narrative.strongAreas,
    weakAreas: data.narrative.weakAreas,
    communicationEvaluation: data.narrative.communicationEvaluation,
    executiveSummary: data.narrative.executiveSummary,
    recommendations: data.narrative.recommendations,
    generatedAt: data.now,
  });

  // M4: Refresh placement readiness best-effort without failing the interview report
  try {
    await recalculatePlacementReadiness(String(interview.userId), "interview_completed");
  } catch (err) {
    console.error("[READINESS] Post-interview recalculation failed:", err);
  }

  return report;
}

export function getEngineStatus() {
  const ai = aiService.getStatus();
  return {
    provider: ai.provider,
    model: ai.model,
    configured: ai.configured,
    supportedDomains: [...SUPPORTED_INTERVIEW_DOMAINS],
    difficultyLevels: ["beginner", "intermediate", "advanced"] as const,
  };
}

export async function createInterviewSession(params: {
  userId: string;
  domains: string[];
  difficulty: InterviewDifficulty;
  durationMinutes: number;
  totalQuestions: number;
}) {
  // Generate Question #1 BEFORE persisting to avoid orphan interview records if AI is unconfigured/fails
  const firstDomain = pickNextDomain(params.domains, 1);
  const firstQ = await generateAdaptiveQuestion({
    domains: params.domains,
    targetDomain: firstDomain,
    targetDifficulty: params.difficulty,
    questionNumber: 1,
    totalQuestions: params.totalQuestions,
    coveredConcepts: [],
    history: [],
    shouldFollowUp: false,
  });

  const startedAt = new Date();
  const endsAt = new Date(startedAt.getTime() + params.durationMinutes * 60_000);
  const domainLabel =
    params.domains.length <= 2
      ? params.domains.join(" & ")
      : `${params.domains.slice(0, 2).join(", ")} +${params.domains.length - 2}`;
  const diffLabel = params.difficulty.charAt(0).toUpperCase() + params.difficulty.slice(1);

  const interview = await Interview.create({
    userId: params.userId,
    title: `${domainLabel} · ${diffLabel} Interview`,
    domains: params.domains,
    initialDifficulty: params.difficulty,
    currentDifficulty: params.difficulty,
    durationMinutes: params.durationMinutes,
    totalQuestions: params.totalQuestions,
    status: "in_progress",
    currentQuestionNumber: 1,
    coveredConcepts: [firstQ.concept],
    difficultyProgression: [
      {
        questionNumber: 1,
        difficulty: params.difficulty,
        score: null,
        reason: "Initial difficulty selected by candidate.",
      },
    ],
    startedAt,
    endsAt,
  });

  const question = await InterviewQuestion.create({
    interviewId: interview._id,
    userId: params.userId,
    questionNumber: 1,
    domain: firstQ.domain,
    concept: firstQ.concept,
    difficulty: firstQ.difficulty,
    questionText: firstQ.questionText,
    isFollowUp: false,
    expectedKeyPoints: firstQ.expectedKeyPoints,
    status: "pending",
    askedAt: startedAt,
  });

  return {
    interview: serializeInterview(interview),
    currentQuestion: serializeQuestion(question),
  };
}

export async function listUserInterviews(userId: string) {
  const interviews = await Interview.find({ userId }).sort({ createdAt: -1 }).limit(50);
  const reportDocs = await InterviewReport.find({
    interviewId: { $in: interviews.map((i) => i._id) },
  })
    .select("interviewId overallScore")
    .lean();

  const scoreMap = new Map(reportDocs.map((r) => [String(r.interviewId), r.overallScore]));

  return interviews.map((i) => ({
    ...serializeInterview(i),
    overallScore: scoreMap.get(String(i._id)) ?? null,
  }));
}

export async function getInterviewDetail(userId: string, interviewId: string) {
  const interview = await Interview.findOne({ _id: interviewId, userId });
  if (!interview) {
    throw ApiError.notFound("Interview session not found.", "INTERVIEW_NOT_FOUND");
  }

  const [questions, answers, report] = await Promise.all([
    InterviewQuestion.find({ interviewId: interview._id }).sort({ questionNumber: 1 }),
    InterviewAnswer.find({ interviewId: interview._id }),
    InterviewReport.findOne({ interviewId: interview._id }),
  ]);

  const answerByQ = new Map(answers.map((a) => [String(a.questionId), serializeAnswer(a)]));
  const timeline = questions.map((q) => ({
    question: serializeQuestion(q),
    answer: answerByQ.get(String(q._id)) ?? null,
  }));

  const pendingQuestion = questions.find((q) => q.status === "pending") ?? null;

  return {
    interview: serializeInterview(interview),
    currentQuestion: pendingQuestion ? serializeQuestion(pendingQuestion) : null,
    timeline,
    report: report
      ? {
          id: String(report._id),
          overallScore: report.overallScore,
          totalQuestions: report.totalQuestions,
          attemptedCount: report.attemptedCount,
          skippedCount: report.skippedCount,
          durationUsedSeconds: report.durationUsedSeconds,
          dimensionAverages: report.dimensionAverages,
          topicPerformance: report.topicPerformance,
          difficultyProgression: report.difficultyProgression,
          strongAreas: report.strongAreas,
          weakAreas: report.weakAreas,
          communicationEvaluation: report.communicationEvaluation,
          executiveSummary: report.executiveSummary,
          recommendations: report.recommendations,
          generatedAt: report.generatedAt.toISOString(),
        }
      : null,
  };
}

export async function submitInterviewAnswer(params: {
  userId: string;
  interviewId: string;
  questionId: string;
  answerText: string;
  timeTakenSeconds: number;
}) {
  const interview = await Interview.findOne({ _id: params.interviewId, userId: params.userId });
  if (!interview) {
    throw ApiError.notFound("Interview session not found.", "INTERVIEW_NOT_FOUND");
  }
  if (interview.status !== "in_progress") {
    throw ApiError.badRequest("This interview has already ended.", undefined, "INTERVIEW_ENDED");
  }

  const question = await InterviewQuestion.findOne({
    _id: params.questionId,
    interviewId: interview._id,
    userId: params.userId,
  }).select("+expectedKeyPoints");

  if (!question) {
    throw ApiError.notFound("Question not found in this interview.", "QUESTION_NOT_FOUND");
  }
  if (question.status !== "pending") {
    throw ApiError.conflict(
      "This question has already been answered or skipped.",
      "QUESTION_ALREADY_HANDLED"
    );
  }

  // M1: Reject repeated answers before calling AI; record attempt & leave question pending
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

  // 1. Do ALL AI calls (evaluation + next question OR report narrative) BEFORE persisting any DB changes
  const evaluation: IAnswerEvaluation = await evaluateCandidateAnswer({
    domain: question.domain,
    concept: question.concept,
    difficulty: question.difficulty,
    questionText: question.questionText,
    expectedKeyPoints: question.expectedKeyPoints,
    answerText: params.answerText,
    userId: params.userId,
  });

  const isFinalQuestion = question.questionNumber >= interview.totalQuestions;
  let generatedNext: Awaited<ReturnType<typeof generateAdaptiveQuestion>> | null = null;
  let precomputedReport: ReportComputation | null = null;

  if (!isFinalQuestion) {
    const nextNumber = question.questionNumber + 1;
    const history = await buildConversationHistory(interview._id as mongoose.Types.ObjectId, {
      questionNumber: question.questionNumber,
      domain: question.domain,
      concept: question.concept,
      difficulty: question.difficulty,
      questionText: question.questionText,
      answerText: params.answerText,
      isSkipped: false,
      overallScore: evaluation.overallScore,
    });
    // M3: Deeper follow-up on 80+, easier foundational follow-up on <50, capped at 2 consecutive
    const trailingFollowUps = countTrailingFollowUps(priorQuestions);
    const wantsFollowUp = evaluation.overallScore >= 80 || evaluation.overallScore < 50;
    const shouldFollowUp = wantsFollowUp && trailingFollowUps < 2;
    const followUpKind: "deeper" | "foundational" | null = shouldFollowUp
      ? evaluation.overallScore >= 80
        ? "deeper"
        : "foundational"
      : null;
    const targetDomain = shouldFollowUp
      ? question.domain
      : pickNextDomain(interview.domains, nextNumber);

    generatedNext = await generateUniqueAdaptiveQuestion(
      {
        domains: interview.domains,
        targetDomain,
        targetDifficulty: evaluation.recommendedNextDifficulty,
        questionNumber: nextNumber,
        totalQuestions: interview.totalQuestions,
        coveredConcepts: interview.coveredConcepts,
        history,
        shouldFollowUp,
        followUpKind,
        userId: params.userId,
      },
      priorQuestions.map((q) => ({ questionText: q.questionText, concept: q.concept }))
    );
  } else {
    precomputedReport = await computeInterviewReportData(interview, {
      questionId: question._id as mongoose.Types.ObjectId,
      answerText: params.answerText,
      isSkipped: false,
      evaluation,
    });
  }

  // 2. Atomically claim the pending question to guard against concurrent double submits
  const claimed = await InterviewQuestion.findOneAndUpdate(
    { _id: question._id, status: "pending" },
    { $set: { status: "answered", answeredAt: new Date() } },
    { new: true }
  );
  if (!claimed) {
    throw ApiError.conflict(
      "This question has already been answered or skipped.",
      "QUESTION_ALREADY_HANDLED"
    );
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
      throw ApiError.conflict(
        "This question has already been answered or skipped.",
        "QUESTION_ALREADY_HANDLED"
      );
    }
    throw err;
  }

  // Update current step score in progression
  const currentStep = interview.difficultyProgression.find(
    (s) => s.questionNumber === question.questionNumber
  );
  if (currentStep) {
    currentStep.score = evaluation.overallScore;
  }

  interview.attemptedCount += 1;
  interview.currentDifficulty = evaluation.recommendedNextDifficulty;

  let nextQuestion = null;
  let report = null;

  if (!isFinalQuestion && generatedNext) {
    const nextNumber = question.questionNumber + 1;
    const createdQ = await InterviewQuestion.create({
      interviewId: interview._id,
      userId: params.userId,
      questionNumber: nextNumber,
      domain: generatedNext.domain,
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

    nextQuestion = serializeQuestion(createdQ);
  } else {
    await interview.save();
    const generatedReport = await finalizeAndGenerateReport(interview, precomputedReport ?? undefined);
    report = {
      id: String(generatedReport._id),
      overallScore: generatedReport.overallScore,
      totalQuestions: generatedReport.totalQuestions,
      attemptedCount: generatedReport.attemptedCount,
      skippedCount: generatedReport.skippedCount,
      durationUsedSeconds: generatedReport.durationUsedSeconds,
      dimensionAverages: generatedReport.dimensionAverages,
      topicPerformance: generatedReport.topicPerformance,
      difficultyProgression: generatedReport.difficultyProgression,
      strongAreas: generatedReport.strongAreas,
      weakAreas: generatedReport.weakAreas,
      communicationEvaluation: generatedReport.communicationEvaluation,
      executiveSummary: generatedReport.executiveSummary,
      recommendations: generatedReport.recommendations,
      generatedAt: generatedReport.generatedAt.toISOString(),
    };
  }

  return {
    interview: serializeInterview(interview),
    evaluation,
    answer: serializeAnswer(answer),
    nextQuestion,
    completed: isFinalQuestion,
    report,
  };
}

export async function skipInterviewQuestion(params: {
  userId: string;
  interviewId: string;
  questionId: string;
  timeTakenSeconds: number;
}) {
  const interview = await Interview.findOne({ _id: params.interviewId, userId: params.userId });
  if (!interview) {
    throw ApiError.notFound("Interview session not found.", "INTERVIEW_NOT_FOUND");
  }
  if (interview.status !== "in_progress") {
    throw ApiError.badRequest("This interview has already ended.", undefined, "INTERVIEW_ENDED");
  }

  const question = await InterviewQuestion.findOne({
    _id: params.questionId,
    interviewId: interview._id,
    userId: params.userId,
  });
  if (!question) {
    throw ApiError.notFound("Question not found in this interview.", "QUESTION_NOT_FOUND");
  }
  if (question.status !== "pending") {
    throw ApiError.conflict(
      "This question has already been answered or skipped.",
      "QUESTION_ALREADY_HANDLED"
    );
  }

  const { nextDifficulty, reason } = computeNextDifficulty(question.difficulty, null, true);

  const isFinalQuestion = question.questionNumber >= interview.totalQuestions;
  let generatedNext: Awaited<ReturnType<typeof generateAdaptiveQuestion>> | null = null;
  let precomputedReport: ReportComputation | null = null;

  // 1. Do ALL AI calls BEFORE persisting any DB state
  if (!isFinalQuestion) {
    const nextNumber = question.questionNumber + 1;
    const history = await buildConversationHistory(interview._id as mongoose.Types.ObjectId, {
      questionNumber: question.questionNumber,
      domain: question.domain,
      concept: question.concept,
      difficulty: question.difficulty,
      questionText: question.questionText,
      answerText: "",
      isSkipped: true,
      overallScore: null,
    });
    const targetDomain = pickNextDomain(interview.domains, nextNumber);
    const priorQuestions = await InterviewQuestion.find({ interviewId: interview._id })
      .select("questionText concept")
      .lean();

    generatedNext = await generateUniqueAdaptiveQuestion(
      {
        domains: interview.domains,
        targetDomain,
        targetDifficulty: nextDifficulty,
        questionNumber: nextNumber,
        totalQuestions: interview.totalQuestions,
        coveredConcepts: interview.coveredConcepts,
        history,
        shouldFollowUp: false,
        userId: params.userId,
      },
      priorQuestions.map((q) => ({ questionText: q.questionText, concept: q.concept }))
    );
  } else {
    precomputedReport = await computeInterviewReportData(interview, {
      questionId: question._id as mongoose.Types.ObjectId,
      answerText: "",
      isSkipped: true,
      evaluation: null,
    });
  }

  // 2. Atomically claim the pending question to prevent double skip/submit races
  const claimed = await InterviewQuestion.findOneAndUpdate(
    { _id: question._id, status: "pending" },
    { $set: { status: "skipped", answeredAt: new Date() } },
    { new: true }
  );
  if (!claimed) {
    throw ApiError.conflict(
      "This question has already been answered or skipped.",
      "QUESTION_ALREADY_HANDLED"
    );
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
      throw ApiError.conflict(
        "This question has already been answered or skipped.",
        "QUESTION_ALREADY_HANDLED"
      );
    }
    throw err;
  }

  interview.skippedCount += 1;
  interview.currentDifficulty = nextDifficulty;

  let nextQuestion = null;
  let report = null;

  if (!isFinalQuestion && generatedNext) {
    const nextNumber = question.questionNumber + 1;
    const createdQ = await InterviewQuestion.create({
      interviewId: interview._id,
      userId: params.userId,
      questionNumber: nextNumber,
      domain: generatedNext.domain,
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

    nextQuestion = serializeQuestion(createdQ);
  } else {
    await interview.save();
    const generatedReport = await finalizeAndGenerateReport(interview, precomputedReport ?? undefined);
    report = {
      id: String(generatedReport._id),
      overallScore: generatedReport.overallScore,
      totalQuestions: generatedReport.totalQuestions,
      attemptedCount: generatedReport.attemptedCount,
      skippedCount: generatedReport.skippedCount,
      durationUsedSeconds: generatedReport.durationUsedSeconds,
      dimensionAverages: generatedReport.dimensionAverages,
      topicPerformance: generatedReport.topicPerformance,
      difficultyProgression: generatedReport.difficultyProgression,
      strongAreas: generatedReport.strongAreas,
      weakAreas: generatedReport.weakAreas,
      communicationEvaluation: generatedReport.communicationEvaluation,
      executiveSummary: generatedReport.executiveSummary,
      recommendations: generatedReport.recommendations,
      generatedAt: generatedReport.generatedAt.toISOString(),
    };
  }

  return {
    interview: serializeInterview(interview),
    nextQuestion,
    completed: isFinalQuestion,
    report,
    reason,
  };
}

export async function endInterviewEarly(userId: string, interviewId: string) {
  const interview = await Interview.findOne({ _id: interviewId, userId });
  if (!interview) {
    throw ApiError.notFound("Interview session not found.", "INTERVIEW_NOT_FOUND");
  }

  const report = await finalizeAndGenerateReport(interview);

  return {
    interview: serializeInterview(interview),
    report: {
      id: String(report._id),
      overallScore: report.overallScore,
      totalQuestions: report.totalQuestions,
      attemptedCount: report.attemptedCount,
      skippedCount: report.skippedCount,
      durationUsedSeconds: report.durationUsedSeconds,
      dimensionAverages: report.dimensionAverages,
      topicPerformance: report.topicPerformance,
      difficultyProgression: report.difficultyProgression,
      strongAreas: report.strongAreas,
      weakAreas: report.weakAreas,
      communicationEvaluation: report.communicationEvaluation,
      executiveSummary: report.executiveSummary,
      recommendations: report.recommendations,
      generatedAt: report.generatedAt.toISOString(),
    },
  };
}
