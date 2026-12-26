import { z } from "zod";
import { SUPPORTED_INTERVIEW_DOMAINS } from "../models";
import { objectIdSchema } from "./common.validator";

export const createInterviewSchema = z
  .object({
    domains: z
      .array(z.enum(SUPPORTED_INTERVIEW_DOMAINS))
      .min(1, "Select at least one technical domain")
      .max(5, "Select up to 5 technical domains"),
    difficulty: z.enum(["beginner", "intermediate", "advanced"]),
    durationMinutes: z.coerce.number().int().min(5).max(120),
    totalQuestions: z.coerce.number().int().min(3).max(20),
  })
  .strict();

export const submitAnswerSchema = z
  .object({
    questionId: objectIdSchema,
    answerText: z
      .string()
      .trim()
      .min(10, "Please provide a more detailed answer (at least 10 characters) or skip the question.")
      .max(8000, "Answer must not exceed 8000 characters"),
    timeTakenSeconds: z.coerce.number().int().min(0).max(7200).optional().default(0),
  })
  .strict();

export const skipQuestionSchema = z
  .object({
    questionId: objectIdSchema,
    timeTakenSeconds: z.coerce.number().int().min(0).max(7200).optional().default(0),
  })
  .strict();

export const interviewIdParamsSchema = z.object({
  interviewId: objectIdSchema,
});
