export interface ApiResponsePayload<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: Record<string, unknown>;
  timestamp: string;
}

export interface ApiErrorPayload {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  requestId?: string;
  timestamp: string;
}

export interface HealthReport {
  service: string;
  tagline: string;
  status: "healthy" | "degraded";
  environment: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
  database: {
    state: "connected" | "connecting" | "disconnected" | "disconnecting" | "unconfigured";
    configured: boolean;
    host: string | null;
    database: string | null;
  };
  services: {
    ai: {
      provider: "groq" | "google-gemini";
      configured: boolean;
      model: string;
    };
    email: {
      configured: boolean;
    };
  };
}
