import { z } from "zod";
import type { IAnswerEvaluation, InterviewDifficulty } from "../models";
import { AIServiceError, aiService } from "./ai";
import {
  INTERVIEWER_SYSTEM_INSTRUCTION,
  buildEvaluateAnswerPrompt,
  buildFinalReportPrompt,
  buildNextQuestionPrompt,
  type ConversationHistoryEntry,
} from "./ai/prompts/interview.prompts";

const DIFFICULTY_ORDER: InterviewDifficulty[] = ["beginner", "intermediate", "advanced"];

export function computeNextDifficulty(
  current: InterviewDifficulty,
  score: number | null,
  isSkipped: boolean
): { nextDifficulty: InterviewDifficulty; reason: string } {
  const idx = DIFFICULTY_ORDER.indexOf(current);

  if (isSkipped) {
    const nextIdx = Math.max(0, idx - 1);
    return {
      nextDifficulty: DIFFICULTY_ORDER[nextIdx],
      reason:
        nextIdx < idx
          ? "Question skipped — stepping difficulty down to rebuild momentum."
          : "Question skipped — maintaining beginner difficulty.",
    };
  }

  const safeScore = score ?? 0;
  if (safeScore >= 80) {
    const nextIdx = Math.min(DIFFICULTY_ORDER.length - 1, idx + 1);
    return {
      nextDifficulty: DIFFICULTY_ORDER[nextIdx],
      reason:
        nextIdx > idx
          ? `Strong response (${safeScore}/100) — increasing difficulty.`
          : `Strong response (${safeScore}/100) — maintaining advanced difficulty.`,
    };
  }

  if (safeScore < 50) {
    const nextIdx = Math.max(0, idx - 1);
    return {
      nextDifficulty: DIFFICULTY_ORDER[nextIdx],
      reason:
        nextIdx < idx
          ? `Incomplete response (${safeScore}/100) — lowering difficulty to focus on fundamentals.`
          : `Score ${safeScore}/100 — maintaining beginner difficulty.`,
    };
  }

  return {
    nextDifficulty: current,
    reason: `Solid baseline performance (${safeScore}/100) — maintaining ${current} difficulty.`,
  };
}

function parseJsonResponse<T>(rawText: string, schema: z.ZodSchema<T>): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    throw AIServiceError.invalidResponse("AI provider returned malformed JSON output.");
  }

  const validated = schema.safeParse(parsedJson);
  if (!validated.success) {
    throw AIServiceError.invalidResponse("AI provider response did not match the expected schema.");
  }
  return validated.data;
}

const generatedQuestionSchema = z.object({
  domain: z.string().min(1).max(60),
  concept: z.string().min(1).max(120),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  isFollowUp: z.boolean().default(false),
  questionText: z.string().min(10).max(2000),
  expectedKeyPoints: z.array(z.string().min(1)).min(1).max(8),
});

const scoreSchema = z.coerce.number().min(0).max(100).transform((v) => Math.round(v));

const evaluationSchema = z.object({
  overallScore: scoreSchema,
  technicalAccuracy: scoreSchema,
  conceptualUnderstanding: scoreSchema,
  completeness: scoreSchema,
  problemSolving: scoreSchema,
  communicationClarity: scoreSchema,
  feedback: z.string().min(5).max(1500),
  strengths: z.array(z.string().min(1)).max(6).default([]),
  improvements: z.array(z.string().min(1)).max(6).default([]),
  keyConceptsDetected: z.array(z.string().min(1)).max(10).default([]),
  difficultyReason: z.string().min(3).max(240),
});

const reportNarrativeSchema = z.object({
  executiveSummary: z.string().min(10).max(2000),
  strongAreas: z.array(z.string().min(1)).max(6).default([]),
  weakAreas: z.array(z.string().min(1)).max(6).default([]),
  communicationEvaluation: z.string().min(10).max(1500),
  recommendations: z.array(z.string().min(1)).max(8).default([]),
});

export async function generateAdaptiveQuestion(params: {
  domains: string[];
  targetDomain: string;
  targetDifficulty: InterviewDifficulty;
  questionNumber: number;
  totalQuestions: number;
  coveredConcepts: string[];
  history: ConversationHistoryEntry[];
  shouldFollowUp: boolean;
  followUpKind?: "deeper" | "foundational" | null;
  userId?: string;
}) {
  const prompt = buildNextQuestionPrompt(params);
  const result = await aiService.generateText(prompt, {
    systemInstruction: INTERVIEWER_SYSTEM_INSTRUCTION,
    temperature: 0.55,
    maxOutputTokens: 2000,
    responseMimeType: "application/json",
    userId: params.userId,
  });

  const parsed = parseJsonResponse(result.text, generatedQuestionSchema);
  return {
    domain: params.targetDomain,
    concept: parsed.concept.trim(),
    difficulty: params.targetDifficulty,
    isFollowUp: params.shouldFollowUp ? parsed.isFollowUp : false,
    questionText: parsed.questionText.trim(),
    expectedKeyPoints: parsed.expectedKeyPoints,
  };
}

export async function evaluateCandidateAnswer(params: {
  domain: string;
  concept: string;
  difficulty: InterviewDifficulty;
  questionText: string;
  expectedKeyPoints: string[];
  answerText: string;
  userId?: string;
}): Promise<IAnswerEvaluation> {
  const prompt = buildEvaluateAnswerPrompt(params);
  const result = await aiService.generateText(prompt, {
    systemInstruction: INTERVIEWER_SYSTEM_INSTRUCTION,
    temperature: 0.2,
    maxOutputTokens: 2200,
    responseMimeType: "application/json",
    userId: params.userId,
  });

  const parsed = parseJsonResponse(result.text, evaluationSchema);
  const { nextDifficulty, reason } = computeNextDifficulty(
    params.difficulty,
    parsed.overallScore,
    false
  );

  return {
    overallScore: parsed.overallScore,
    technicalAccuracy: parsed.technicalAccuracy,
    conceptualUnderstanding: parsed.conceptualUnderstanding,
    completeness: parsed.completeness,
    problemSolving: parsed.problemSolving,
    communicationClarity: parsed.communicationClarity,
    feedback: parsed.feedback.trim(),
    strengths: parsed.strengths ?? [],
    improvements: parsed.improvements ?? [],
    recommendedNextDifficulty: nextDifficulty,
    difficultyReason: parsed.difficultyReason || reason,
    keyConceptsDetected: parsed.keyConceptsDetected ?? [],
  };
}

export async function generateReportNarrative(params: {
  domains: string[];
  overallScore: number;
  attemptedCount: number;
  skippedCount: number;
  totalQuestions: number;
  dimensionAverages: {
    technicalAccuracy: number;
    conceptualUnderstanding: number;
    completeness: number;
    problemSolving: number;
    communicationClarity: number;
  };
  topicSummary: string;
  qaTranscript: string;
}) {
  const prompt = buildFinalReportPrompt(params);
  const result = await aiService.generateText(prompt, {
    systemInstruction: INTERVIEWER_SYSTEM_INSTRUCTION,
    temperature: 0.3,
    maxOutputTokens: 2500,
    responseMimeType: "application/json",
  });

  const narrative = parseJsonResponse(result.text, reportNarrativeSchema);
  return {
    executiveSummary: narrative.executiveSummary,
    strongAreas: narrative.strongAreas ?? [],
    weakAreas: narrative.weakAreas ?? [],
    communicationEvaluation: narrative.communicationEvaluation,
    recommendations: narrative.recommendations ?? [],
  };
}
