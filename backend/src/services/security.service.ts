import type mongoose from "mongoose";
import { env } from "../config/env";
import {
  LoginActivity,
  PasswordHistory,
  SecurityAlert,
  type LoginActivityStatus,
  type SecurityAlertSeverity,
  type SecurityAlertType,
} from "../models";
import { verifyPassword } from "../utils/crypto";
import type { DeviceContext } from "../utils/device";
import { sendSecurityAlertEmail } from "./email.service";

export async function recordLoginActivity(params: {
  userId: mongoose.Types.ObjectId | null;
  emailAttempted: string;
  status: LoginActivityStatus;
  failureReason?: string | null;
  device: DeviceContext;
}): Promise<void> {
  await LoginActivity.create({
    userId: params.userId,
    emailAttempted: params.emailAttempted.toLowerCase(),
    status: params.status,
    failureReason: params.failureReason ?? null,
    ipAddress: params.device.ipAddress,
    deviceName: params.device.deviceName,
    browser: params.device.browser,
    os: params.device.os,
    userAgent: params.device.userAgent,
  });
}

export async function createSecurityAlert(params: {
  userId: mongoose.Types.ObjectId;
  email: string;
  fullName: string;
  type: SecurityAlertType;
  severity: SecurityAlertSeverity;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  sendEmailNotification?: boolean;
  emailDetails?: Array<{ label: string; value: string }>;
}): Promise<void> {
  let emailSent = false;

  if (params.sendEmailNotification) {
    const result = await sendSecurityAlertEmail({
      to: params.email,
      fullName: params.fullName,
      title: params.title,
      message: params.message,
      securityUrl: `${env.primaryFrontendUrl}/security`,
      details: params.emailDetails,
    });
    emailSent = result.sent;
  }

  await SecurityAlert.create({
    userId: params.userId,
    type: params.type,
    severity: params.severity,
    title: params.title,
    message: params.message,
    metadata: params.metadata,
    emailSent,
  });
}

export async function isPasswordReused(
  userId: mongoose.Types.ObjectId,
  candidatePassword: string
): Promise<boolean> {
  if (env.PASSWORD_HISTORY_COUNT <= 0) return false;

  const history = await PasswordHistory.find({ userId })
    .sort({ createdAt: -1 })
    .limit(env.PASSWORD_HISTORY_COUNT)
    .select("passwordHash")
    .lean();

  for (const entry of history) {
    if (await verifyPassword(candidatePassword, entry.passwordHash)) {
      return true;
    }
  }
  return false;
}

export async function recordPasswordHistory(
  userId: mongoose.Types.ObjectId,
  passwordHash: string
): Promise<void> {
  await PasswordHistory.create({ userId, passwordHash });

  if (env.PASSWORD_HISTORY_COUNT > 0) {
    const overflow = await PasswordHistory.find({ userId })
      .sort({ createdAt: -1 })
      .skip(env.PASSWORD_HISTORY_COUNT)
      .select("_id")
      .lean();

    if (overflow.length > 0) {
      await PasswordHistory.deleteMany({ _id: { $in: overflow.map((doc) => doc._id) } });
    }
  }
}
