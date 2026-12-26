import { z } from "zod";
import {
  EXPERIENCE_LEVELS,
  INTERVIEW_ROUND_TYPES,
  SUPPORTED_RECRUITER_ROLES,
} from "../models";
import { objectIdSchema } from "./common.validator";

export const createCompanySessionSchema = z
  .object({
    companySlug: z.string().trim().toLowerCase().min(2).max(40),
    targetRole: z.enum(SUPPORTED_RECRUITER_ROLES),
    experienceLevel: z.enum(EXPERIENCE_LEVELS),
    difficulty: z.enum(["beginner", "intermediate", "advanced"]),
    durationMinutes: z.coerce.number().int().min(10).max(120),
    selectedRounds: z
      .array(z.enum(INTERVIEW_ROUND_TYPES))
      .min(1, "Select at least one interview round")
      .max(6),
    questionsPerRound: z.coerce.number().int().min(1).max(4).default(2),
  })
  .strict();

export const sessionIdParamsSchema = z.object({
  sessionId: objectIdSchema,
});

export const companyAnswerSchema = z
  .object({
    questionId: objectIdSchema,
    answerText: z
      .string()
      .trim()
      .min(10, "Please provide a detailed answer (at least 10 characters) or skip the question.")
      .max(8000),
    timeTakenSeconds: z.coerce.number().int().min(0).max(7200).optional().default(0),
  })
  .strict();

export const companySkipSchema = z
  .object({
    questionId: objectIdSchema,
    timeTakenSeconds: z.coerce.number().int().min(0).max(7200).optional().default(0),
  })
  .strict();
