import { aiConfig, isAIConfigured } from "./ai.config";
import { AIServiceError } from "./ai.errors";
import type {
  AIGenerationOptions,
  AIGenerationResult,
  AIProvider,
  AIServiceConfig,
} from "./ai.types";

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
  error?: { message?: string };
}

interface GroqResponsePayload {
  choices?: Array<{
    message?: { content?: string | null };
    finish_reason?: string;
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  error?: { message?: string };
}

class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private globalTimestamps: number[] = [];
  private readonly windowMs = 60_000;

  constructor(
    private readonly maxPerUser: number,
    private readonly globalCeiling: number
  ) {}

  consume(userKey = "system"): void {
    const now = Date.now();

    // Check higher global ceiling first
    this.globalTimestamps = this.globalTimestamps.filter((ts) => now - ts < this.windowMs);
    if (this.globalTimestamps.length >= this.globalCeiling) {
      const oldest = this.globalTimestamps[0] ?? now;
      const retryAfterMs = Math.max(1000, this.windowMs - (now - oldest));
      throw AIServiceError.rateLimited(retryAfterMs, "global");
    }

    // Enforce per-user sliding window
    const userTimestamps = (this.buckets.get(userKey) ?? []).filter(
      (ts) => now - ts < this.windowMs
    );
    if (userTimestamps.length >= this.maxPerUser) {
      const oldest = userTimestamps[0] ?? now;
      const retryAfterMs = Math.max(1000, this.windowMs - (now - oldest));
      this.buckets.set(userKey, userTimestamps);
      throw AIServiceError.rateLimited(retryAfterMs, "user");
    }

    userTimestamps.push(now);
    this.buckets.set(userKey, userTimestamps);
    this.globalTimestamps.push(now);
  }
}

/**
 * Centralized server-side AI client supporting Groq (OpenAI-compatible REST API)
 * and Google Gemini API. Provider is selected via AI_PROVIDER in backend/.env.
 */
export class AIService {
  private readonly config: AIServiceConfig;
  private readonly rateLimiter: SlidingWindowRateLimiter;

  constructor(config: AIServiceConfig = aiConfig) {
    this.config = config;
    const globalMax = config.globalMaxRequestsPerMinute ?? config.maxRequestsPerMinute * 5;
    this.rateLimiter = new SlidingWindowRateLimiter(config.maxRequestsPerMinute, globalMax);
  }

  public getStatus(): {
    provider: AIProvider;
    configured: boolean;
    model: string;
    timeoutMs: number;
  } {
    return {
      provider: this.config.provider,
      configured: Boolean(this.config.apiKey && this.config.apiKey.length > 0),
      model: this.config.model,
      timeoutMs: this.config.timeoutMs,
    };
  }

  public async generateText(
    prompt: string,
    options: AIGenerationOptions = {}
  ): Promise<AIGenerationResult> {
    if (!isAIConfigured() || !this.config.apiKey) {
      throw AIServiceError.notConfigured(this.config.provider);
    }

    this.rateLimiter.consume(options.userId ?? "system");

    const model = options.model ?? this.config.model;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();

    try {
      if (this.config.provider === "groq") {
        return await this.generateWithGroq(prompt, options, model, controller.signal, startedAt);
      }
      return await this.generateWithGemini(prompt, options, model, controller.signal, startedAt);
    } catch (error) {
      if (error instanceof AIServiceError) {
        throw error;
      }
      if (error instanceof Error && error.name === "AbortError") {
        throw AIServiceError.timeout(timeoutMs);
      }
      const message =
        error instanceof Error ? error.message : "Failed to communicate with AI provider";
      throw AIServiceError.upstreamError(message);
    } finally {
      clearTimeout(timer);
    }
  }

  private async generateWithGroq(
    prompt: string,
    options: AIGenerationOptions,
    model: string,
    signal: AbortSignal,
    startedAt: number
  ): Promise<AIGenerationResult> {
    const messages: Array<{ role: "system" | "user"; content: string }> = [];
    if (options.systemInstruction) {
      messages.push({ role: "system", content: options.systemInstruction });
    }
    messages.push({ role: "user", content: prompt });

    const requestBody: Record<string, unknown> = {
      model,
      messages,
      ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
      ...(options.maxOutputTokens !== undefined ? { max_tokens: options.maxOutputTokens } : {}),
      ...(options.responseMimeType === "application/json"
        ? { response_format: { type: "json_object" } }
        : {}),
    };

    const response = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify(requestBody),
      signal,
    });

    const payload = (await response.json()) as GroqResponsePayload;

    if (!response.ok) {
      if (response.status === 429) {
        throw AIServiceError.rateLimited();
      }
      throw AIServiceError.upstreamError(
        payload.error?.message ?? `Groq API returned HTTP ${response.status}`
      );
    }

    const choice = payload.choices?.[0];
    const text = choice?.message?.content ?? "";
    if (!text.trim()) {
      throw AIServiceError.invalidResponse("Received an empty response from Groq.");
    }

    return {
      text,
      model,
      finishReason: choice?.finish_reason,
      usage: payload.usage
        ? {
            promptTokens: payload.usage.prompt_tokens ?? 0,
            completionTokens: payload.usage.completion_tokens ?? 0,
            totalTokens: payload.usage.total_tokens ?? 0,
          }
        : undefined,
      latencyMs: Date.now() - startedAt,
    };
  }

  private async generateWithGemini(
    prompt: string,
    options: AIGenerationOptions,
    model: string,
    signal: AbortSignal,
    startedAt: number
  ): Promise<AIGenerationResult> {
    const endpoint = `${this.config.baseUrl}/models/${encodeURIComponent(model)}:generateContent`;
    const requestBody: Record<string, unknown> = {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
        ...(options.maxOutputTokens !== undefined
          ? { maxOutputTokens: options.maxOutputTokens }
          : {}),
        ...(options.responseMimeType ? { responseMimeType: options.responseMimeType } : {}),
      },
    };

    if (options.systemInstruction) {
      requestBody.systemInstruction = { parts: [{ text: options.systemInstruction }] };
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": this.config.apiKey ?? "",
      },
      body: JSON.stringify(requestBody),
      signal,
    });

    const payload = (await response.json()) as GeminiResponsePayload;

    if (!response.ok) {
      if (response.status === 429) {
        throw AIServiceError.rateLimited();
      }
      throw AIServiceError.upstreamError(
        payload.error?.message ?? `Gemini API returned HTTP ${response.status}`
      );
    }

    const candidate = payload.candidates?.[0];
    const text = candidate?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
    if (!text.trim()) {
      throw AIServiceError.invalidResponse("Received an empty response from Gemini.");
    }

    return {
      text,
      model,
      finishReason: candidate?.finishReason,
      usage: payload.usageMetadata
        ? {
            promptTokens: payload.usageMetadata.promptTokenCount ?? 0,
            completionTokens: payload.usageMetadata.candidatesTokenCount ?? 0,
            totalTokens: payload.usageMetadata.totalTokenCount ?? 0,
          }
        : undefined,
      latencyMs: Date.now() - startedAt,
    };
  }
}

export const aiService = new AIService();
