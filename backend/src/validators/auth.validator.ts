import { z } from "zod";

export const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long")
  .max(128, "Password must not exceed 128 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character");

const sanitizedEmail = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address")
  .max(254, "Email address is too long");

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(100, "Full name must not exceed 100 characters"),
    email: sanitizedEmail,
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .strict()
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const verifyEmailSchema = z
  .object({
    token: z.string().trim().min(16, "Verification token is invalid").max(256),
  })
  .strict();

export const resendVerificationSchema = z
  .object({
    email: sanitizedEmail,
  })
  .strict();

export const loginSchema = z
  .object({
    email: sanitizedEmail,
    password: z.string().min(1, "Password is required").max(128),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: sanitizedEmail,
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, "Reset token is invalid").max(256),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .strict()
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required").max(128),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your new password"),
    revokeOtherSessions: z.boolean().optional().default(true),
  })
  .strict()
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const sessionIdParamsSchema = z.object({
  sessionId: z.string().uuid("Invalid session identifier"),
});

export const alertIdParamsSchema = z.object({
  alertId: z
    .string()
    .trim()
    .regex(/^[a-f\d]{24}$/i, "Invalid alert identifier"),
});
