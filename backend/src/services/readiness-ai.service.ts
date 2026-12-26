import crypto from "node:crypto";
import { z } from "zod";
import { ROADMAP_CATEGORIES, type CandidateTrack, type IRoadmapItem } from "../models";
import { AIServiceError, aiService } from "./ai";
import {
  READINESS_SYSTEM_INSTRUCTION,
  buildLearningRoadmapPrompt,
  buildResumeAnalysisPrompt,
} from "./ai/prompts/readiness.prompts";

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

const resumeSchema = z.object({
  extracted: z.object({
    education: z.array(z.string()).default([]),
    technicalSkills: z.array(z.string()).default([]),
    projects: z.array(z.string()).default([]),
    internships: z.array(z.string()).default([]),
    workExperience: z.array(z.string()).default([]),
    certifications: z.array(z.string()).default([]),
    achievements: z.array(z.string()).default([]),
  }),
  insights: z.object({
    missingSkills: z.array(z.string()).default([]),
    weaknesses: z.array(z.string()).default([]),
    skillGaps: z.array(z.string()).default([]),
    industryRelevanceSummary: z.string().default(""),
    improvementOpportunities: z.array(z.string()).default([]),
  }),
  scores: z.object({
    resumeQuality: scoreField,
    industryRelevance: scoreField,
    atsClarity: scoreField,
  }),
});

const roadmapSchema = z.object({
  summary: z.string().min(10).max(1200),
  items: z
    .array(
      z.object({
        category: z.enum(ROADMAP_CATEGORIES),
        title: z.string().min(3).max(140),
        description: z.string().min(10).max(600),
        priority: z.enum(["high", "medium", "low"]),
        estimatedHours: z.coerce.number().int().min(1).max(200),
        targetSkill: z.string().min(1).max(80),
      })
    )
    .min(3)
    .max(15),
});

export async function analyzeResumeWithAI(params: {
  resumeText: string;
  targetTrack: CandidateTrack;
  targetRole: string;
}) {
  const prompt = buildResumeAnalysisPrompt(params);
  const result = await aiService.generateText(prompt, {
    systemInstruction: READINESS_SYSTEM_INSTRUCTION,
    temperature: 0.2,
    maxOutputTokens: 2800,
    responseMimeType: "application/json",
  });

  const parsed = parseJson(result.text, resumeSchema);
  return {
    extracted: {
      education: parsed.extracted.education ?? [],
      technicalSkills: parsed.extracted.technicalSkills ?? [],
      projects: parsed.extracted.projects ?? [],
      internships: parsed.extracted.internships ?? [],
      workExperience: parsed.extracted.workExperience ?? [],
      certifications: parsed.extracted.certifications ?? [],
      achievements: parsed.extracted.achievements ?? [],
    },
    insights: {
      missingSkills: parsed.insights.missingSkills ?? [],
      weaknesses: parsed.insights.weaknesses ?? [],
      skillGaps: parsed.insights.skillGaps ?? [],
      industryRelevanceSummary: parsed.insights.industryRelevanceSummary ?? "",
      improvementOpportunities: parsed.insights.improvementOpportunities ?? [],
    },
    scores: parsed.scores,
  };
}

export async function generateRoadmapWithAI(params: {
  candidateTrack: CandidateTrack;
  targetRole: string;
  overallScore: number;
  classification: string;
  skillBreakdown: string;
  missingSkills: string[];
  weakAreas: string[];
  recentHistory?: string[];
  completedItems?: string[];
}): Promise<{ summary: string; items: IRoadmapItem[] }> {
  const prompt = buildLearningRoadmapPrompt(params);
  const result = await aiService.generateText(prompt, {
    systemInstruction: READINESS_SYSTEM_INSTRUCTION,
    temperature: 0.35,
    maxOutputTokens: 3200,
    responseMimeType: "application/json",
  });

  const parsed = parseJson(result.text, roadmapSchema);
  return {
    summary: parsed.summary,
    items: parsed.items.map((item) => ({
      itemId: crypto.randomUUID(),
      category: item.category,
      title: item.title,
      description: item.description,
      priority: item.priority,
      estimatedHours: item.estimatedHours,
      targetSkill: item.targetSkill,
    })),
  };
}
