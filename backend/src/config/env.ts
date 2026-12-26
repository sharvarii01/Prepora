import crypto from "node:crypto";
import dotenv from "dotenv";
import path from "node:path";
import { z } from "zod";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined));

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4001),

  // MongoDB
  MONGODB_URI: optionalString,

  // Custom JWT configuration
  JWT_SECRET: optionalString,
  JWT_REFRESH_SECRET: optionalString,
  JWT_EXPIRES_IN: z.string().trim().default("7d"),
  JWT_ACCESS_EXPIRES_IN: z.string().trim().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().trim().default("7d"),

  // Security & Auth Policies
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  EMAIL_VERIFICATION_EXPIRES_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  PASSWORD_RESET_EXPIRES_MINUTES: z.coerce.number().int().min(5).max(180).default(30),
  AUTH_MAX_FAILED_ATTEMPTS: z.coerce.number().int().min(3).max(20).default(5),
  AUTH_LOCKOUT_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
  SESSION_MAX_CONCURRENT: z.coerce.number().int().min(1).max(20).default(5),
  SESSION_INACTIVITY_HOURS: z.coerce.number().int().min(1).max(720).default(72),
  PASSWORD_HISTORY_COUNT: z.coerce.number().int().min(0).max(24).default(5),
  // M8: Default password expiry policy (90 days; set 0 to disable)
  PASSWORD_EXPIRY_DAYS: z.coerce.number().int().min(0).max(365).default(90),
  COOKIE_DOMAIN: optionalString,

  // AI Service Configuration (Groq default, Google Gemini optional — server-side only)
  AI_PROVIDER: z.enum(["groq", "google-gemini"]).default("groq"),
  GROQ_API_KEY: optionalString,
  GROQ_MODEL: z.string().trim().default("openai/gpt-oss-120b"),
  GEMINI_API_KEY: optionalString,
  GEMINI_MODEL: z.string().trim().default("gemini-2.0-flash"),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  AI_USER_MAX_REQUESTS_PER_MINUTE: z.coerce.number().int().min(1).max(300).default(20),
  AI_GLOBAL_MAX_REQUESTS_PER_MINUTE: z.coerce.number().int().min(1).max(2000).default(120),

  // Nodemailer SMTP configuration
  EMAIL_HOST: optionalString,
  EMAIL_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  EMAIL_SECURE: z
    .enum(["true", "false"])
    .optional()
    .transform((val) => val === "true"),
  EMAIL_USER: optionalString,
  EMAIL_PASSWORD: optionalString,
  EMAIL_FROM: z.string().trim().default("PREPORA <no-reply@prepora.local>"),

  // Frontend URL (CORS allowlist; comma-separated for multiple origins)
  FRONTEND_URL: z.string().trim().default("http://localhost:4000"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  console.error(`[ENV] Invalid environment configuration:\n${issues}`);
  process.exit(1);
}

const data = parsed.data;

if (data.NODE_ENV === "production") {
  const missing: string[] = [];
  if (!data.MONGODB_URI) missing.push("MONGODB_URI");
  if (!data.JWT_SECRET || data.JWT_SECRET.length < 32) {
    missing.push("JWT_SECRET (minimum 32 characters)");
  }
  if (!data.JWT_REFRESH_SECRET || data.JWT_REFRESH_SECRET.length < 32) {
    missing.push("JWT_REFRESH_SECRET (minimum 32 characters)");
  }
  if (missing.length > 0) {
    console.error(
      `[ENV] Missing required production environment variables:\n${missing.map((m) => `  - ${m}`).join("\n")}`
    );
    process.exit(1);
  }
}

// Generate ephemeral per-process secrets ONLY in non-production when omitted,
// so no hardcoded static secret ever exists in source control.
const resolvedJwtSecret =
  data.JWT_SECRET ??
  (() => {
    console.warn("[ENV] JWT_SECRET not set. Using ephemeral in-memory secret for development.");
    return crypto.randomBytes(48).toString("hex");
  })();

const resolvedRefreshSecret =
  data.JWT_REFRESH_SECRET ??
  crypto.createHash("sha256").update(`${resolvedJwtSecret}:refresh`).digest("hex");

const allowedOrigins = data.FRONTEND_URL.split(",")
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

export const env = {
  ...data,
  JWT_SECRET: resolvedJwtSecret,
  JWT_REFRESH_SECRET: resolvedRefreshSecret,
  isProduction: data.NODE_ENV === "production",
  isDevelopment: data.NODE_ENV === "development",
  isTest: data.NODE_ENV === "test",
  allowedOrigins,
  primaryFrontendUrl: allowedOrigins[0] ?? "http://localhost:4000",
} as const;

export type AppEnv = typeof env;
