import { z } from "zod";
import type {
  ExperienceLevel,
  IAnswerEvaluation,
  ICompanyProfile,
  InterviewDifficulty,
  InterviewRoundType,
} from "../models";
import { AIServiceError, aiService } from "./ai";
import type { ConversationHistoryEntry } from "./ai/prompts/interview.prompts";
import { INTERVIEWER_SYSTEM_INSTRUCTION } from "./ai/prompts/interview.prompts";
import {
  buildCompanyEvaluationPrompt,
  buildCompanyQuestionPrompt,
  buildCompanyReportPrompt,
} from "./ai/prompts/recruiter.prompts";
import { computeNextDifficulty } from "./interview-ai.service";

function parseJson<T>(rawText: string, schema: z.ZodSchema<T>): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw AIServiceError.invalidResponse("AI provider returned malformed JSON output.");
  }

  const result = schema.safeParse(parsed);
  if (!result.success) {
    throw AIServiceError.invalidResponse("AI provider response did not match expected schema.");
  }
  return result.data;
}

const scoreField = z.coerce.number().min(0).max(100).transform((v) => Math.round(v));

const companyQuestionSchema = z.object({
  domain: z.string().min(1).max(80),
  concept: z.string().min(1).max(120),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  isFollowUp: z.boolean().default(false),
  questionText: z.string().min(10).max(2000),
  expectedKeyPoints: z.array(z.string().min(1)).min(1).max(8),
});

const companyEvalSchema = z.object({
  overallScore: scoreField,
  technicalAccuracy: scoreField,
  conceptualUnderstanding: scoreField,
  completeness: scoreField,
  problemSolving: scoreField,
  communicationClarity: scoreField,
  feedback: z.string().min(5).max(1500),
  strengths: z.array(z.string().min(1)).max(6).default([]),
  improvements: z.array(z.string().min(1)).max(6).default([]),
  keyConceptsDetected: z.array(z.string().min(1)).max(10).default([]),
  difficultyReason: z.string().min(3).max(240),
});

const companyReportSchema = z.object({
  executiveSummary: z.string().min(10).max(2000),
  technicalStrengths: z.array(z.string().min(1)).max(6).default([]),
  weaknesses: z.array(z.string().min(1)).max(6).default([]),
  expectedPerformanceStandards: z.string().min(10).max(1500),
  communicationEvaluation: z.string().min(10).max(1500),
  recommendations: z.array(z.string().min(1)).max(8).default([]),
  suggestedTopics: z.array(z.string().min(1)).max(8).default([]),
});

export async function generateCompanyQuestion(params: {
  company: ICompanyProfile;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  roundType: InterviewRoundType;
  targetDifficulty: InterviewDifficulty;
  questionNumber: number;
  totalQuestions: number;
  coveredConcepts: string[];
  history: ConversationHistoryEntry[];
  shouldFollowUp: boolean;
  followUpKind?: "deeper" | "foundational" | null;
  userId?: string;
}) {
  const prompt = buildCompanyQuestionPrompt(params);
  const result = await aiService.generateText(prompt, {
    systemInstruction: INTERVIEWER_SYSTEM_INSTRUCTION,
    temperature: 0.55,
    maxOutputTokens: 2000,
    responseMimeType: "application/json",
    userId: params.userId,
  });

  const parsed = parseJson(result.text, companyQuestionSchema);
  return {
    domain: parsed.domain.trim(),
    concept: parsed.concept.trim(),
    difficulty: params.targetDifficulty,
    isFollowUp: params.shouldFollowUp ? (parsed.isFollowUp ?? false) : false,
    questionText: parsed.questionText.trim(),
    expectedKeyPoints: parsed.expectedKeyPoints,
  };
}

export async function evaluateCompanyAnswer(params: {
  company: ICompanyProfile;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  roundType: InterviewRoundType;
  difficulty: InterviewDifficulty;
  questionText: string;
  expectedKeyPoints: string[];
  answerText: string;
  userId?: string;
}): Promise<IAnswerEvaluation> {
  const prompt = buildCompanyEvaluationPrompt(params);
  const result = await aiService.generateText(prompt, {
    systemInstruction: INTERVIEWER_SYSTEM_INSTRUCTION,
    temperature: 0.2,
    maxOutputTokens: 2200,
    responseMimeType: "application/json",
    userId: params.userId,
  });

  const parsed = parseJson(result.text, companyEvalSchema);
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

export async function generateCompanyReportNarrative(params: {
  company: ICompanyProfile;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  overallScore: number;
  attemptedCount: number;
  skippedCount: number;
  totalQuestions: number;
  roundSummary: string;
  dimensionAverages: Record<string, number>;
  qaTranscript: string;
}) {
  const prompt = buildCompanyReportPrompt(params);
  const result = await aiService.generateText(prompt, {
    systemInstruction: INTERVIEWER_SYSTEM_INSTRUCTION,
    temperature: 0.3,
    maxOutputTokens: 2500,
    responseMimeType: "application/json",
  });

  const parsed = parseJson(result.text, companyReportSchema);
  return {
    executiveSummary: parsed.executiveSummary,
    technicalStrengths: parsed.technicalStrengths ?? [],
    weaknesses: parsed.weaknesses ?? [],
    expectedPerformanceStandards: parsed.expectedPerformanceStandards,
    communicationEvaluation: parsed.communicationEvaluation,
    recommendations: parsed.recommendations ?? [],
    suggestedTopics: parsed.suggestedTopics ?? [],
  };
}
