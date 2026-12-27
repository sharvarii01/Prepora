import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { env } from "../config/env";
import { Session, User, isUserPasswordExpired, type ISession, type IUser } from "../models";
import { resolveRolePermissions } from "../services/rbac.service";
import { ApiError } from "../utils/ApiError";
import { COOKIE_NAMES } from "../utils/cookies";
import { timingSafeEqualHex } from "../utils/crypto";
import { verifyAccessToken } from "../utils/jwt";

export interface AuthContext {
  user: IUser;
  session: ISession;
  permissions: string[];
  hierarchyLevel: number;
}

declare module "express-serve-static-core" {
  interface Request {
    auth?: AuthContext;
  }
}

export function requireDatabaseReady(_req: Request, _res: Response, next: NextFunction): void {
  if (mongoose.connection.readyState !== 1) {
    next(
      ApiError.serviceUnavailable(
        "Database is currently unavailable. Configure MONGODB_URI and ensure MongoDB is running.",
        "DATABASE_UNAVAILABLE"
      )
    );
    return;
  }
  next();
}

/**
 * Validates the HTTP-only access JWT, backing Session record server-side,
 * and resolves fresh role permissions from MongoDB (with short TTL cache).
 */
export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const cookieToken = req.cookies?.[COOKIE_NAMES.ACCESS_TOKEN] as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : undefined;
    const token = cookieToken || bearerToken;

    if (!token) {
      throw ApiError.unauthorized("Authentication required. Please sign in.", "AUTH_REQUIRED");
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw ApiError.unauthorized("Access token is invalid or expired.", "TOKEN_INVALID");
    }

    const session = await Session.findOne({ sessionId: payload.sid, userId: payload.sub });
    if (!session || session.isRevoked) {
      throw ApiError.unauthorized(
        "This session has been revoked or no longer exists. Please sign in again.",
        "SESSION_REVOKED"
      );
    }

    const now = Date.now();
    const inactivityLimitMs = env.SESSION_INACTIVITY_HOURS * 3_600_000;

    if (session.expiresAt.getTime() <= now) {
      session.isRevoked = true;
      session.revokedAt = new Date();
      session.revokedReason = "expired";
      await session.save();
      throw ApiError.unauthorized(
        "Your session has expired. Please sign in again.",
        "SESSION_EXPIRED"
      );
    }

    if (now - session.lastActiveAt.getTime() > inactivityLimitMs) {
      session.isRevoked = true;
      session.revokedAt = new Date();
      session.revokedReason = "inactivity_timeout";
      await session.save();
      throw ApiError.unauthorized(
        "Your session expired due to inactivity. Please sign in again.",
        "SESSION_INACTIVE"
      );
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      throw ApiError.unauthorized("Account is inactive or no longer exists.", "ACCOUNT_INACTIVE");
    }

    // Enforce cross-device single active session policy on access-token validation as well
    if (user.activeSessionId && user.activeSessionId !== session.sessionId) {
      session.isRevoked = true;
      session.revokedAt = new Date();
      session.revokedReason = "replaced_by_new_device_login";
      await session.save();
      throw ApiError.unauthorized(
        "This session was signed out because your account logged in on another device.",
        "SESSION_REVOKED"
      );
    }

    // M8: Block protected APIs when password is expired, except auth recovery/session endpoints
    if (isUserPasswordExpired(user)) {
      const normalizedPath = (req.originalUrl ?? "").split("?")[0];
      const allowedWhenExpired = new Set([
        "/api/v1/auth/me",
        "/api/v1/auth/change-password",
        "/api/v1/auth/logout",
        "/api/v1/auth/refresh",
      ]);
      if (!allowedWhenExpired.has(normalizedPath)) {
        throw ApiError.forbidden(
          "Your password has expired. Please update your password in Account Security to continue.",
          "PASSWORD_EXPIRED"
        );
      }
    }

    const { permissions, hierarchyLevel } = await resolveRolePermissions(user.role);

    if (now - session.lastActiveAt.getTime() > 60_000) {
      session.lastActiveAt = new Date();
      await session.save();
    }

    req.auth = { user, session, permissions, hierarchyLevel };
    next();
  } catch (error) {
    next(error);
  }
}

export function requireVerifiedEmail(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    next(ApiError.unauthorized("Authentication required.", "AUTH_REQUIRED"));
    return;
  }

  if (!req.auth.user.isEmailVerified) {
    next(
      ApiError.forbidden(
        "Please verify your email address before performing this action.",
        "EMAIL_NOT_VERIFIED"
      )
    );
    return;
  }

  next();
}

/**
 * Double-submit cookie CSRF protection for cookie-authenticated state-changing requests.
 */
export function verifyCsrf(req: Request, _res: Response, next: NextFunction): void {
  const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
  if (safeMethods.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const hasAuthCookie = Boolean(
    req.cookies?.[COOKIE_NAMES.ACCESS_TOKEN] || req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN]
  );

  if (!hasAuthCookie) {
    next();
    return;
  }

  const csrfCookie = req.cookies?.[COOKIE_NAMES.CSRF_TOKEN] as string | undefined;
  const csrfHeader = req.header("x-csrf-token");

  if (!csrfCookie || !csrfHeader || !timingSafeEqualHex(csrfCookie, csrfHeader)) {
    next(
      ApiError.forbidden(
        "Invalid or missing CSRF token. Refresh the page and try again.",
        "CSRF_INVALID"
      )
    );
    return;
  }

  next();
}
