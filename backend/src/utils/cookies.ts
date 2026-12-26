import type { CookieOptions, Response } from "express";
import { env } from "../config/env";
import { generateSecureToken } from "./crypto";

export const COOKIE_NAMES = {
  ACCESS_TOKEN: "prepora_access",
  REFRESH_TOKEN: "prepora_refresh",
  CSRF_TOKEN: "prepora_csrf",
  DEVICE_ID: "prepora_device_id",
} as const;

export function parseDurationToMs(duration: string, fallbackMs: number): number {
  const match = /^(\d+)\s*([smhd])$/i.exec(duration.trim());
  if (!match) return fallbackMs;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multiplier =
    unit === "s" ? 1000 : unit === "m" ? 60_000 : unit === "h" ? 3_600_000 : 86_400_000;
  return value * multiplier;
}

function baseCookieOptions(maxAgeMs: number): CookieOptions {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    maxAge: maxAgeMs,
    path: "/",
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string
): string {
  const accessMaxAge = parseDurationToMs(env.JWT_ACCESS_EXPIRES_IN, 15 * 60_000);
  const refreshMaxAge = parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 86_400_000);

  res.cookie(COOKIE_NAMES.ACCESS_TOKEN, accessToken, baseCookieOptions(accessMaxAge));
  res.cookie(COOKIE_NAMES.REFRESH_TOKEN, refreshToken, {
    ...baseCookieOptions(refreshMaxAge),
    path: "/api/v1/auth",
  });

  const csrfToken = generateSecureToken(24);
  res.cookie(COOKIE_NAMES.CSRF_TOKEN, csrfToken, {
    httpOnly: false,
    secure: env.isProduction,
    sameSite: "lax",
    maxAge: refreshMaxAge,
    path: "/",
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });

  return csrfToken;
}

export function setCsrfCookie(res: Response): string {
  const csrfToken = generateSecureToken(24);
  res.cookie(COOKIE_NAMES.CSRF_TOKEN, csrfToken, {
    httpOnly: false,
    secure: env.isProduction,
    sameSite: "lax",
    maxAge: 7 * 86_400_000,
    path: "/",
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });
  return csrfToken;
}

export function setDeviceIdCookie(res: Response, existingDeviceId?: string): string {
  const deviceId =
    existingDeviceId && existingDeviceId.length >= 8
      ? existingDeviceId
      : generateSecureToken(24);
  res.cookie(COOKIE_NAMES.DEVICE_ID, deviceId, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    maxAge: 2 * 365 * 86_400_000, // 2 years
    path: "/",
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });
  return deviceId;
}

export function clearAuthCookies(res: Response): void {
  const shared: CookieOptions = {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
  res.clearCookie(COOKIE_NAMES.ACCESS_TOKEN, { ...shared, path: "/" });
  res.clearCookie(COOKIE_NAMES.REFRESH_TOKEN, { ...shared, path: "/api/v1/auth" });
  res.clearCookie(COOKIE_NAMES.CSRF_TOKEN, {
    ...shared,
    httpOnly: false,
    path: "/",
  });
}
