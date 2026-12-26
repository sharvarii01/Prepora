import { z } from "zod";
import { objectIdSchema, paginationQuerySchema } from "./common.validator";

export const createRoleSchema = z
  .object({
    name: z
      .string()
      .trim()
      .toLowerCase()
      .min(2)
      .max(40)
      .regex(/^[a-z0-9_-]+$/, "Role name may only contain lowercase letters, numbers, - and _"),
    displayName: z.string().trim().min(2).max(60),
    description: z.string().trim().max(300).optional().default(""),
    hierarchyLevel: z.coerce.number().int().min(1).max(99).default(20),
    permissionKeys: z.array(z.string().trim().toLowerCase().min(1)).default([]),
  })
  .strict();

export const roleIdParamsSchema = z.object({
  roleId: objectIdSchema,
});

export const userIdParamsSchema = z.object({
  userId: objectIdSchema,
});

export const studentIdParamsSchema = z.object({
  studentId: objectIdSchema,
});

export const assignmentIdParamsSchema = z.object({
  assignmentId: objectIdSchema,
});

export const syncRolePermissionsSchema = z
  .object({
    permissionKeys: z.array(z.string().trim().toLowerCase().min(1)),
  })
  .strict();

export const assignUserRoleSchema = z
  .object({
    roleName: z.string().trim().toLowerCase().min(2).max(40),
  })
  .strict();

export const updateUserStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export const listUsersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(120).optional(),
  role: z.string().trim().max(40).optional(),
});

export const assignMentorSchema = z
  .object({
    mentorId: objectIdSchema,
    studentId: objectIdSchema,
    notes: z.string().trim().max(300).optional(),
  })
  .strict();

export const mentorFeedbackSchema = z
  .object({
    notes: z.string().trim().min(1, "Feedback message cannot be empty.").max(300),
  })
  .strict();

export const auditLogsQuerySchema = paginationQuerySchema.extend({
  outcome: z.enum(["all", "success", "denied", "failure"]).optional(),
  action: z.string().trim().max(80).optional(),
});
