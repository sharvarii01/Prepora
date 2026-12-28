import { apiRequest } from "@/services/api";
import type {
  ActiveSession,
  AuthUser,
  LoginActivityItem,
  PaginationMeta,
  SecurityAlertItem,
} from "@/types";

export async function ensureCsrfToken(): Promise<void> {
  await apiRequest<{ csrfToken: string }>("/auth/csrf", { method: "GET" });
}

export async function registerAccount(input: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}) {
  const { payload } = await apiRequest<{ user: AuthUser; emailSent: boolean }>("/auth/register", {
    method: "POST",
    body: input,
    timeoutMs: 30_000,
  });
  return payload;
}

export async function verifyEmailAddress(token: string) {
  const { payload } = await apiRequest<{ user: AuthUser }>("/auth/verify-email", {
    method: "POST",
    body: { token },
  });
  return payload;
}

export async function resendVerification(email: string) {
  const { payload } = await apiRequest<Record<string, never>>(
    "/auth/resend-verification",
    {
      method: "POST",
      body: { email },
      timeoutMs: 30_000,
    }
  );
  return payload;
}

export async function loginAccount(input: { email: string; password: string }) {
  const { payload } = await apiRequest<{
    user: AuthUser;
    sessionId: string;
    permissions: string[];
    csrfToken: string;
  }>("/auth/login", {
    method: "POST",
    body: input,
  });
  return payload;
}

export async function refreshSession() {
  const { payload } = await apiRequest<{
    user: AuthUser;
    sessionId: string;
    permissions: string[];
    csrfToken: string;
  }>("/auth/refresh", {
    method: "POST",
  });
  return payload;
}

export async function logoutAccount() {
  const { payload } = await apiRequest<{ loggedOut: boolean }>("/auth/logout", {
    method: "POST",
  });
  return payload;
}

export async function forgotPasswordRequest(email: string) {
  const { payload } = await apiRequest<Record<string, never>>("/auth/forgot-password", {
    method: "POST",
    body: { email },
    timeoutMs: 30_000,
  });
  return payload;
}

export async function resetPasswordRequest(input: {
  token: string;
  password: string;
  confirmPassword: string;
}) {
  const { payload } = await apiRequest<{ reset: boolean }>("/auth/reset-password", {
    method: "POST",
    body: input,
  });
  return payload;
}

export async function changePasswordRequest(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  revokeOtherSessions: boolean;
}) {
  const { payload } = await apiRequest<{ revokedSessionsCount: number; user: AuthUser }>(
    "/auth/change-password",
    {
      method: "POST",
      body: input,
    }
  );
  return payload;
}

export async function fetchCurrentUser() {
  const { payload } = await apiRequest<{
    user: AuthUser;
    sessionId: string;
    permissions: string[];
  }>("/auth/me", {
    method: "GET",
    cache: "no-store",
  });
  return payload.data;
}

export async function fetchActiveSessions() {
  const { payload } = await apiRequest<{ sessions: ActiveSession[] }>("/auth/sessions", {
    method: "GET",
    cache: "no-store",
  });
  return payload.data.sessions;
}

export async function revokeSession(sessionId: string) {
  const { payload } = await apiRequest<{ isCurrentRevoked: boolean }>(
    `/auth/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: "DELETE",
    }
  );
  return payload;
}

export async function revokeAllOtherSessions() {
  const { payload } = await apiRequest<{ revokedCount: number }>("/auth/sessions/others", {
    method: "DELETE",
  });
  return payload;
}

export async function fetchLoginHistory(page = 1, limit = 15) {
  const { payload } = await apiRequest<{ history: LoginActivityItem[] }>(
    `/auth/login-history?page=${page}&limit=${limit}`,
    {
      method: "GET",
      cache: "no-store",
    }
  );
  return {
    items: payload.data.history,
    meta: payload.meta as unknown as PaginationMeta,
  };
}

export async function fetchSecurityAlerts(page = 1, limit = 15) {
  const { payload } = await apiRequest<{ alerts: SecurityAlertItem[] }>(
    `/auth/security-alerts?page=${page}&limit=${limit}`,
    {
      method: "GET",
      cache: "no-store",
    }
  );
  return {
    items: payload.data.alerts,
    meta: payload.meta as unknown as PaginationMeta,
  };
}

export async function markAlertAsRead(alertId: string) {
  const { payload } = await apiRequest<{ id: string; isRead: boolean; readAt: string | null }>(
    `/auth/security-alerts/${encodeURIComponent(alertId)}/read`,
    {
      method: "PATCH",
    }
  );
  return payload.data;
}
