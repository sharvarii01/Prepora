import { ApiError } from "../../utils/ApiError";

export type AIErrorCode =
  | "AI_NOT_CONFIGURED"
  | "AI_TIMEOUT"
  | "AI_RATE_LIMITED"
  | "AI_UPSTREAM_ERROR"
  | "AI_INVALID_RESPONSE";

export class AIServiceError extends ApiError {
  constructor(
    statusCode: number,
    message: string,
    code: AIErrorCode,
    details?: unknown
  ) {
    super(statusCode, message, { code, details });
    this.name = "AIServiceError";
  }

  static notConfigured(provider: "groq" | "google-gemini" = "groq"): AIServiceError {
    const message =
      provider === "groq"
        ? "Groq API key is not configured on the server. Set GROQ_API_KEY in backend/.env."
        : "Google Gemini API key is not configured on the server. Set GEMINI_API_KEY in backend/.env.";
    return new AIServiceError(503, message, "AI_NOT_CONFIGURED");
  }

  static timeout(timeoutMs: number): AIServiceError {
    return new AIServiceError(
      504,
      `AI provider request timed out after ${timeoutMs}ms.`,
      "AI_TIMEOUT"
    );
  }

  static rateLimited(retryAfterMs?: number, scope: "user" | "global" = "user"): AIServiceError {
    const retrySeconds = retryAfterMs ? Math.max(1, Math.ceil(retryAfterMs / 1000)) : null;
    const message = retrySeconds
      ? scope === "global"
        ? `Platform AI capacity limit reached. Please wait ${retrySeconds}s and try again.`
        : `Your AI request limit was reached. Please wait ${retrySeconds}s and try again.`
      : "AI service rate limit exceeded. Please wait a moment and try again.";
    return new AIServiceError(
      429,
      message,
      "AI_RATE_LIMITED",
      retryAfterMs ? { retryAfterMs, retrySeconds, scope } : { scope }
    );
  }

  static upstreamError(message: string, details?: unknown): AIServiceError {
    return new AIServiceError(502, message, "AI_UPSTREAM_ERROR", details);
  }

  static invalidResponse(message = "Received an empty or invalid response from AI provider."): AIServiceError {
    return new AIServiceError(502, message, "AI_INVALID_RESPONSE");
  }
}
