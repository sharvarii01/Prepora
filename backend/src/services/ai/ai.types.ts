export type AIProvider = "groq" | "google-gemini";

export interface AIServiceConfig {
  provider: AIProvider;
  apiKey?: string;
  model: string;
  timeoutMs: number;
  maxRetries: number;
  maxRequestsPerMinute: number;
  globalMaxRequestsPerMinute?: number;
  baseUrl: string;
}

export interface AIGenerationOptions {
  model?: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  systemInstruction?: string;
  responseMimeType?: "text/plain" | "application/json";
  userId?: string;
}

export interface AIGenerationResult {
  text: string;
  model: string;
  finishReason?: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  latencyMs: number;
}

export interface PromptTemplate<TVariables extends Record<string, string | number>> {
  id: string;
  version: string;
  description: string;
  systemInstruction: string;
  render: (variables: TVariables) => string;
}
