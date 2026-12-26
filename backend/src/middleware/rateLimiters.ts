import rateLimit from "express-rate-limit";
import { env } from "../config/env";

function createLimiter(maxRequests: number, windowMinutes: number, message: string) {
  return rateLimit({
    windowMs: windowMinutes * 60_000,
    max: env.isTest ? maxRequests * 50 : maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: "RATE_LIMITED",
        message,
      },
      timestamp: new Date().toISOString(),
    },
  });
}

export const loginRateLimiter = createLimiter(
  15,
  15,
  "Too many login attempts from this IP. Please try again in 15 minutes."
);

export const registerRateLimiter = createLimiter(
  10,
  60,
  "Too many registration attempts from this IP. Please try again later."
);

export const recoveryRateLimiter = createLimiter(
  8,
  30,
  "Too many recovery requests from this IP. Please wait before trying again."
);

export const verificationRateLimiter = createLimiter(
  10,
  30,
  "Too many verification requests from this IP. Please wait before trying again."
);
