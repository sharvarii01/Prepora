import crypto from "node:crypto";
import type { Request } from "express";
import { UAParser } from "ua-parser-js";

export interface DeviceContext {
  userAgent: string;
  ipAddress: string;
  browser: string;
  os: string;
  deviceType: string;
  deviceName: string;
  deviceFingerprint: string;
}

export function extractClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0]?.trim() || req.ip || "unknown";
  }
  return req.ip || req.socket.remoteAddress || "unknown";
}

export function extractDeviceContext(req: Request, deviceIdOverride?: string): DeviceContext {
  const userAgent = (req.headers["user-agent"] ?? "Unknown Agent").slice(0, 512);
  const ipAddress = extractClientIp(req);
  const parser = new UAParser(userAgent);
  const result = parser.getResult();

  const browserName = result.browser.name ?? "Unknown Browser";
  const browserVersion = result.browser.version?.split(".")[0];
  const browser = browserVersion ? `${browserName} ${browserVersion}` : browserName;

  const osName = result.os.name ?? "Unknown OS";
  const osVersion = result.os.version;
  const os = osVersion ? `${osName} ${osVersion}` : osName;

  const deviceType = result.device.type ?? "desktop";
  const vendorModel = [result.device.vendor, result.device.model].filter(Boolean).join(" ").trim();
  const deviceName = vendorModel || `${osName} · ${browserName}`;

  const cookieDeviceId =
    deviceIdOverride ?? (req.cookies?.prepora_device_id as string | undefined);
  const fingerprintSeed =
    cookieDeviceId && cookieDeviceId.trim().length > 0
      ? `device:${cookieDeviceId.trim()}`
      : `${browserName}|${osName}|${deviceType}|${vendorModel}`;
  const deviceFingerprint = crypto.createHash("sha256").update(fingerprintSeed).digest("hex");

  return {
    userAgent,
    ipAddress,
    browser,
    os,
    deviceType,
    deviceName,
    deviceFingerprint,
  };
}
