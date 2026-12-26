import { z } from "zod";
import type { ChallengeCadence, ChallengeCategory, InterviewDifficulty } from "../models";
import { AIServiceError, aiService } from "./ai";
import {
  ARENA_SYSTEM_INSTRUCTION,
  buildEvaluateChallengePrompt,
  buildGenerateChallengePrompt,
} from "./ai/prompts/arena.prompts";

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

const challengeGenSchema = z.object({
  title: z.string().min(4).max(140),
  description: z.string().min(10).max(400),
  promptText: z.string().min(15).max(3000),
  expectedKeyPoints: z.array(z.string().min(1)).min(1).max(8),
});

const challengeEvalSchema = z.object({
  correctness: scoreField,
  technicalUnderstanding: scoreField,
  problemSolving: scoreField,
  responseQuality: scoreField,
  communication: scoreField,
  overallScore: scoreField,
  feedback: z.string().min(5).max(1500),
  strengths: z.array(z.string()).max(6).default([]),
  improvements: z.array(z.string()).max(6).default([]),
});

export async function generateChallengeWithAI(params: {
  category: ChallengeCadence extends never ? never : ChallengeCategory;
  cadence: ChallengeCadence;
  difficulty: InterviewDifficulty;
  recentTitles: string[];
}) {
  const prompt = buildGenerateChallengePrompt(params);
  const result = await aiService.generateText(prompt, {
    systemInstruction: ARENA_SYSTEM_INSTRUCTION,
    temperature: 0.65,
    maxOutputTokens: 2000,
    responseMimeType: "application/json",
  });

  return parseJson(result.text, challengeGenSchema);
}

export async function evaluateChallengeSubmissionWithAI(params: {
  category: ChallengeCategory;
  difficulty: InterviewDifficulty;
  title: string;
  promptText: string;
  expectedKeyPoints: string[];
  responseText: string;
}) {
  const prompt = buildEvaluateChallengePrompt(params);
  const result = await aiService.generateText(prompt, {
    systemInstruction: ARENA_SYSTEM_INSTRUCTION,
    temperature: 0.2,
    maxOutputTokens: 2200,
    responseMimeType: "application/json",
  });

  const parsed = parseJson(result.text, challengeEvalSchema);
  return {
    provider: aiService.getStatus().provider,
    correctness: parsed.correctness,
    technicalUnderstanding: parsed.technicalUnderstanding,
    problemSolving: parsed.problemSolving,
    responseQuality: parsed.responseQuality,
    communication: parsed.communication,
    overallScore: parsed.overallScore,
    feedback: parsed.feedback.trim(),
    strengths: parsed.strengths ?? [],
    improvements: parsed.improvements ?? [],
  };
}
