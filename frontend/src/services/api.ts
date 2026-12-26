import { publicEnv } from "@/lib/env";
import type { ApiErrorResponse, ApiResponse } from "@/types";

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly requestId?: string;

  constructor(
    message: string,
    statusCode: number,
    code = "REQUEST_FAILED",
    details?: unknown,
    requestId?: string
  ) {
    super(message);
    this.name = "ApiClientError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  timeoutMs?: number;
  skipAuthRefresh?: boolean;
}

const NO_REFRESH_ENDPOINTS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
  "/auth/verify-email",
  "/auth/resend-verification",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/csrf",
]);

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
  const match = new RegExp(`(?:^|;\\s*)${escaped}=([^;]+)`).exec(document.cookie);
  return match ? decodeURIComponent(match[1]) : null;
}

let inFlightRefresh: Promise<boolean> | null = null;

export async function attemptCookieRefresh(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    try {
      const csrfToken = readCookie("prepora_csrf");
      const response = await fetch(`${publicEnv.apiUrl}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
        },
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

/**
 * Centralized frontend REST client communicating with the Express API.
 * - Preserves HTTP-only cookies via credentials: "include"
 * - Attaches X-CSRF-Token header from double-submit cookie on mutating requests
 * - Transparently rotates expired access cookies via /auth/refresh and retries once
 */
export async function apiRequest<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<{ payload: ApiResponse<T>; latencyMs: number; status: number }> {
  const {
    body,
    timeoutMs = 10_000,
    headers,
    method = "GET",
    skipAuthRefresh = false,
    ...rest
  } = options;
  const normalizedEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const url = `${publicEnv.apiUrl}${normalizedEndpoint}`;
  const upperMethod = method.toUpperCase();
  const isMutating = !["GET", "HEAD", "OPTIONS"].includes(upperMethod);

  const runFetch = async () => {
    const csrfToken = isMutating ? readCookie("prepora_csrf") : null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = performance.now();

    try {
      const response = await fetch(url, {
        ...rest,
        method: upperMethod,
        credentials: "include",
        headers: {
          Accept: "application/json",
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
          ...headers,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const latencyMs = Math.round(performance.now() - startedAt);
      const json = (await response.json().catch(() => null)) as
        | ApiResponse<T>
        | ApiErrorResponse
        | null;

      return { response, latencyMs, json };
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let { response, latencyMs, json } = await runFetch();

    // Auto-refresh once when short-lived access cookie expired mid-session
    if (
      response.status === 401 &&
      !skipAuthRefresh &&
      !NO_REFRESH_ENDPOINTS.has(normalizedEndpoint)
    ) {
      const refreshed = await attemptCookieRefresh();
      if (refreshed) {
        ({ response, latencyMs, json } = await runFetch());
      }
    }

    if (!json) {
      throw new ApiClientError(
        `Received an unexpected non-JSON response (HTTP ${response.status}).`,
        response.status,
        "INVALID_RESPONSE"
      );
    }

    if (!response.ok || json.success === false) {
      // Note: /health intentionally returns 503 with success: true when DB is degraded.
      if (json.success === true) {
        return { payload: json, latencyMs, status: response.status };
      }

      const errPayload = json as ApiErrorResponse;
      throw new ApiClientError(
        errPayload.error?.message || `Request failed with HTTP ${response.status}`,
        response.status,
        errPayload.error?.code || "API_ERROR",
        errPayload.error?.details,
        errPayload.requestId
      );
    }

    return { payload: json, latencyMs, status: response.status };
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new ApiClientError(
        `Request timed out after ${timeoutMs}ms. Verify the Express backend is running.`,
        408,
        "REQUEST_TIMEOUT"
      );
    }

    throw new ApiClientError(
      `Unable to reach the PREPORA API at ${publicEnv.apiUrl}. Ensure the backend server is running and CORS is configured.`,
      0,
      "NETWORK_ERROR"
    );
  }
}
