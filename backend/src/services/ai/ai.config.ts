import { env } from "../../config/env";
import type { AIServiceConfig } from "./ai.types";

export const aiConfig: AIServiceConfig =
  env.AI_PROVIDER === "google-gemini"
    ? {
        provider: "google-gemini",
        apiKey: env.GEMINI_API_KEY,
        model: env.GEMINI_MODEL,
        timeoutMs: env.GEMINI_TIMEOUT_MS,
        maxRetries: 2,
        maxRequestsPerMinute: env.AI_USER_MAX_REQUESTS_PER_MINUTE,
        globalMaxRequestsPerMinute: env.AI_GLOBAL_MAX_REQUESTS_PER_MINUTE,
        baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      }
    : {
        provider: "groq",
        apiKey: env.GROQ_API_KEY,
        model: env.GROQ_MODEL,
        timeoutMs: env.AI_TIMEOUT_MS,
        maxRetries: 2,
        maxRequestsPerMinute: env.AI_USER_MAX_REQUESTS_PER_MINUTE,
        globalMaxRequestsPerMinute: env.AI_GLOBAL_MAX_REQUESTS_PER_MINUTE,
        baseUrl: "https://api.groq.com/openai/v1",
      };

export function isAIConfigured(): boolean {
  return Boolean(aiConfig.apiKey && aiConfig.apiKey.length > 0);
}
