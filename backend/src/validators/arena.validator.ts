import { z } from "zod";
import { CHALLENGE_CADENCES, CHALLENGE_CATEGORIES } from "../models";
import { objectIdSchema, paginationQuerySchema } from "./common.validator";

export const listChallengesQuerySchema = paginationQuerySchema.extend({
  category: z.enum(["all", ...CHALLENGE_CATEGORIES]).optional(),
  cadence: z.enum(["all", ...CHALLENGE_CADENCES]).optional(),
  difficulty: z.enum(["all", "beginner", "intermediate", "advanced"]).optional(),
});

export const generateChallengeSchema = z
  .object({
    category: z.enum(CHALLENGE_CATEGORIES),
    cadence: z.enum(CHALLENGE_CADENCES),
    difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  })
  .strict();

export const submitChallengeSchema = z
  .object({
    responseText: z
      .string()
      .trim()
      .min(15, "Please provide a complete response (at least 15 characters).")
      .max(8000),
    timeTakenSeconds: z.coerce.number().int().min(0).max(7200).optional().default(0),
  })
  .strict();

export const challengeIdParamsSchema = z.object({
  challengeId: objectIdSchema,
});

export const leaderboardQuerySchema = paginationQuerySchema.extend({
  scope: z.enum(["global", "weekly", "monthly", "category"]).default("global"),
  category: z.enum(["all", ...CHALLENGE_CATEGORIES]).optional().default("all"),
});
