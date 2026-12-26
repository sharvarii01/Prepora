import type { Request, Response } from "express";
import { toSafeUser } from "../models";
import * as authService from "../services/auth.service";
import { resolveRolePermissions } from "../services/rbac.service";
import { ApiError } from "../utils/ApiError";
import { sendResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";
import {
  COOKIE_NAMES,
  clearAuthCookies,
  setAuthCookies,
  setCsrfCookie,
  setDeviceIdCookie,
} from "../utils/cookies";
import { extractClientIp, extractDeviceContext } from "../utils/device";
import { verifyAccessToken, verifyRefreshToken } from "../utils/jwt";

export const issueCsrfToken = asyncHandler(async (_req: Request, res: Response) => {
  const csrfToken = setCsrfCookie(res);
  sendResponse(res, 200, "CSRF token issued", { csrfToken });
});

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { fullName, email, password } = req.body as {
    fullName: string;
    email: string;
    password: string;
  };
  const result = await authService.registerUser({ fullName, email, password });
  sendResponse(
    res,
    201,
    result.emailSent
      ? "Account created successfully. Please check your email to verify your account."
      : "Account created successfully. Email verification is required, and SMTP is not configured on this server.",
    result
  );
});

export const verifyEmail = asyncHandler(async (req: Request, res: Response) => {
  const { token } = req.body as { token: string };
  const result = await authService.verifyEmailToken(token);
  sendResponse(res, 200, "Email address verified successfully. You can now sign in.", result);
});

export const resendVerification = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body as { email: string };
  const result = await authService.resendVerificationEmail(email);
  sendResponse(res, 200, result.message, {});
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body as { email: string; password: string };
  const existingDeviceId = req.cookies?.[COOKIE_NAMES.DEVICE_ID] as string | undefined;
  const deviceId = setDeviceIdCookie(res, existingDeviceId);
  const device = extractDeviceContext(req, deviceId);
  const result = await authService.loginUser({ email, password }, device);

  const csrfToken = setAuthCookies(res, result.accessToken, result.refreshToken);
  const { permissions } = await resolveRolePermissions(result.user.role);

  sendResponse(res, 200, "Signed in successfully.", {
    user: result.user,
    sessionId: result.sessionId,
    permissions,
    csrfToken,
  });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const rawRefreshToken = req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN] as string | undefined;
  if (!rawRefreshToken) {
    throw ApiError.unauthorized("Refresh token missing.", "REFRESH_MISSING");
  }

  const existingDeviceId = req.cookies?.[COOKIE_NAMES.DEVICE_ID] as string | undefined;
  const deviceId = setDeviceIdCookie(res, existingDeviceId);
  const device = extractDeviceContext(req, deviceId);
  const result = await authService.refreshAuthSession(rawRefreshToken, device);
  const csrfToken = setAuthCookies(res, result.accessToken, result.refreshToken);
  const { permissions } = await resolveRolePermissions(result.user.role);

  sendResponse(res, 200, "Session refreshed.", {
    user: result.user,
    sessionId: result.sessionId,
    permissions,
    csrfToken,
  });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  let sessionId = req.auth?.session.sessionId;
  if (!sessionId) {
    const cookieToken = req.cookies?.[COOKIE_NAMES.ACCESS_TOKEN] as string | undefined;
    if (cookieToken) {
      try {
        sessionId = verifyAccessToken(cookieToken).sid;
      } catch {
        sessionId = undefined;
      }
    }
  }
  // M10: Fallback to refresh cookie when access cookie is missing or expired
  if (!sessionId) {
    const refreshCookie = req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN] as string | undefined;
    if (refreshCookie) {
      try {
        sessionId = verifyRefreshToken(refreshCookie).sid;
      } catch {
        sessionId = undefined;
      }
    }
  }

  await authService.logoutSession(sessionId);
  clearAuthCookies(res);
  sendResponse(res, 200, "Signed out successfully.", { loggedOut: true });
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body as { email: string };
  const result = await authService.requestPasswordReset(email, extractClientIp(req));
  sendResponse(res, 200, result.message, {});
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { token, password } = req.body as { token: string; password: string };
  const device = extractDeviceContext(req);
  await authService.resetPasswordWithToken(token, password, device);
  clearAuthCookies(res);
  sendResponse(
    res,
    200,
    "Password has been reset successfully. Please sign in with your new password.",
    { reset: true }
  );
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { currentPassword, newPassword, revokeOtherSessions } = req.body as {
    currentPassword: string;
    newPassword: string;
    revokeOtherSessions: boolean;
  };

  const result = await authService.changeAuthenticatedPassword({
    userId: String(req.auth.user._id),
    currentSessionId: req.auth.session.sessionId,
    currentPassword,
    newPassword,
    revokeOtherSessions,
    device: extractDeviceContext(req),
  });

  sendResponse(res, 200, "Password updated successfully.", result);
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  sendResponse(res, 200, "Authenticated user profile retrieved.", {
    user: toSafeUser(req.auth.user),
    sessionId: req.auth.session.sessionId,
    permissions: req.auth.permissions,
  });
});

export const getSessions = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const sessions = await authService.listActiveSessions(
    String(req.auth.user._id),
    req.auth.session.sessionId
  );
  sendResponse(res, 200, "Active sessions retrieved.", { sessions });
});

export const deleteSession = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { sessionId } = req.params as { sessionId: string };
  const result = await authService.revokeSingleSession(
    req.auth.user,
    sessionId,
    req.auth.session.sessionId
  );

  if (result.isCurrentRevoked) {
    clearAuthCookies(res);
  }

  sendResponse(res, 200, "Session terminated successfully.", result);
});

export const deleteOtherSessions = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const result = await authService.revokeOtherSessions(
    req.auth.user,
    req.auth.session.sessionId
  );
  sendResponse(
    res,
    200,
    result.revokedCount > 0
      ? `Terminated ${result.revokedCount} other active session(s).`
      : "No other active sessions found.",
    result
  );
});

export const getLoginHistory = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const result = await authService.getLoginHistory(String(req.auth.user._id), page, limit);
  sendResponse(res, 200, "Login history retrieved.", { history: result.items }, result.meta);
});

export const getSecurityAlerts = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const result = await authService.getSecurityAlerts(String(req.auth.user._id), page, limit);
  sendResponse(res, 200, "Security alerts retrieved.", { alerts: result.items }, result.meta);
});

export const markAlertRead = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { alertId } = req.params as { alertId: string };
  const result = await authService.markSecurityAlertRead(String(req.auth.user._id), alertId);
  sendResponse(res, 200, "Security alert marked as read.", result);
});
