import { z } from "zod";
import { CANDIDATE_TRACKS, SKILL_CATEGORIES } from "../models";
import { objectIdSchema } from "./common.validator";

export const uploadResumeBodySchema = z.object({
  targetTrack: z.enum(CANDIDATE_TRACKS).default("fresher"),
  targetRole: z.string().trim().min(2).max(80).default("Software Engineer"),
});

export const skillSelfAssessmentSchema = z
  .object({
    ratings: z
      .array(
        z.object({
          category: z.enum(SKILL_CATEGORIES),
          score: z.coerce.number().min(0).max(100),
        })
      )
      .min(1)
      .max(8),
  })
  .strict();

export const generateRoadmapSchema = z
  .object({
    candidateTrack: z.enum(CANDIDATE_TRACKS).default("fresher"),
    targetRole: z.string().trim().min(2).max(80).default("Software Engineer"),
  })
  .strict();

export const updateRoadmapProgressSchema = z
  .object({
    completed: z.boolean(),
    notes: z.string().trim().max(400).optional(),
  })
  .strict();

export const roadmapProgressParamsSchema = z.object({
  roadmapId: objectIdSchema,
  itemId: z.string().trim().min(4).max(120),
});

export const updateReadinessConfigSchema = z
  .object({
    weights: z.object({
      resumeQuality: z.coerce.number().min(0).max(100),
      technicalKnowledge: z.coerce.number().min(0).max(100),
      interviewPerformance: z.coerce.number().min(0).max(100),
      problemSolving: z.coerce.number().min(0).max(100),
      communication: z.coerce.number().min(0).max(100),
      industryRelevance: z.coerce.number().min(0).max(100),
    }),
    thresholds: z.object({
      placementReadyMin: z.coerce.number().int().min(60).max(98),
      needsImprovementMin: z.coerce.number().int().min(20).max(79),
      highPotentialMinScore: z.coerce.number().int().min(40).max(90),
      highPotentialMinGrowth: z.coerce.number().int().min(1).max(30),
    }),
  })
  .strict()
  .refine(
    (data) => {
      const w = data.weights;
      const sum =
        w.resumeQuality +
        w.technicalKnowledge +
        w.interviewPerformance +
        w.problemSolving +
        w.communication +
        w.industryRelevance;
      return Math.abs(sum - 100) < 0.001;
    },
    { message: "Readiness weights must sum to exactly 100.", path: ["weights"] }
  )
  .refine((data) => data.thresholds.needsImprovementMin < data.thresholds.placementReadyMin, {
    message: "needsImprovementMin must be lower than placementReadyMin.",
    path: ["thresholds"],
  });
