import mongoose from "mongoose";
import { env } from "../config/env";
import {
  EmailVerificationToken,
  LoginActivity,
  PasswordResetToken,
  Role,
  SecurityAlert,
  Session,
  User,
  toSafeUser,
  type ISession,
  type IUser,
  type SafeUserDTO,
} from "../models";
import { ApiError } from "../utils/ApiError";
import { parseDurationToMs } from "../utils/cookies";
import {
  generateSecureToken,
  generateSessionId,
  hashPassword,
  hashToken,
  timingSafeEqualHex,
  verifyPassword,
} from "../utils/crypto";
import type { DeviceContext } from "../utils/device";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../utils/jwt";
import { sendPasswordResetEmail, sendVerificationEmail } from "./email.service";
import {
  createSecurityAlert,
  isPasswordReused,
  recordLoginActivity,
  recordPasswordHistory,
} from "./security.service";

function computePasswordExpiry(): Date | null {
  if (env.PASSWORD_EXPIRY_DAYS <= 0) return null;
  return new Date(Date.now() + env.PASSWORD_EXPIRY_DAYS * 86_400_000);
}

async function issueEmailVerificationToken(user: IUser): Promise<{
  emailSent: boolean;
  emailReason?: string;
}> {
  await EmailVerificationToken.updateMany(
    { userId: user._id, usedAt: null },
    { $set: { usedAt: new Date() } }
  );

  const rawToken = generateSecureToken(32);
  const expiresAt = new Date(Date.now() + env.EMAIL_VERIFICATION_EXPIRES_HOURS * 3_600_000);

  await EmailVerificationToken.create({
    userId: user._id,
    tokenHash: hashToken(rawToken),
    expiresAt,
  });

  const verificationUrl = `${env.primaryFrontendUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
  const mailResult = await sendVerificationEmail({
    to: user.email,
    fullName: user.fullName,
    verificationUrl,
    expiresInHours: env.EMAIL_VERIFICATION_EXPIRES_HOURS,
  });

  return { emailSent: mailResult.sent, emailReason: mailResult.reason };
}

async function createSessionWithTokens(
  user: IUser,
  device: DeviceContext
): Promise<{
  accessToken: string;
  refreshToken: string;
  session: ISession;
}> {
  const sessionId = generateSessionId();
  const jti = generateSecureToken(16);
  const refreshToken = signRefreshToken({ sub: String(user._id), sid: sessionId, jti });
  const accessToken = signAccessToken({
    sub: String(user._id),
    sid: sessionId,
    role: user.role,
  });

  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 86_400_000)
  );

  // Atomically claim a strictly increasing sessionVersion and set the single authoritative
  // activeSessionId on the User document. MongoDB serializes updates per User document so
  // concurrent logins across devices can never leave multiple valid active sessions.
  const claimedUser = await User.findOneAndUpdate(
    { _id: user._id },
    { $inc: { sessionVersion: 1 }, $set: { activeSessionId: sessionId } },
    { new: true }
  ).select("sessionVersion activeSessionId");
  const claimedVersion = claimedUser?.sessionVersion ?? 1;

  const session = await Session.create({
    userId: user._id,
    sessionId,
    sessionVersion: claimedVersion,
    refreshTokenHash: hashToken(refreshToken),
    deviceFingerprint: device.deviceFingerprint,
    deviceName: device.deviceName,
    deviceType: device.deviceType,
    browser: device.browser,
    os: device.os,
    ipAddress: device.ipAddress,
    lastActiveAt: now,
    expiresAt,
  });

  // Revoke only strictly older sessions (sessionVersion < claimedVersion, or legacy sessions
  // without a sessionVersion). A newer concurrent login can never be revoked by an older one.
  const olderVersionFilter = {
    userId: user._id,
    sessionId: { $ne: sessionId },
    isRevoked: false,
    $or: [
      { sessionVersion: { $lt: claimedVersion } },
      { sessionVersion: { $exists: false } },
      { sessionVersion: null },
    ],
  };

  await Session.updateMany(
    { ...olderVersionFilter, deviceFingerprint: device.deviceFingerprint },
    {
      $set: {
        isRevoked: true,
        revokedAt: now,
        revokedReason: "replaced_by_same_device_login",
      },
    }
  );
  await Session.updateMany(
    { ...olderVersionFilter, deviceFingerprint: { $ne: device.deviceFingerprint } },
    {
      $set: {
        isRevoked: true,
        revokedAt: now,
        revokedReason: "replaced_by_new_device_login",
      },
    }
  );

  // Close the final micro-race window: if a newer concurrent login already claimed a higher
  // sessionVersion before our Session document was inserted, mark our losing session revoked.
  const latestUser = await User.findById(user._id).select("activeSessionId sessionVersion").lean();
  if (latestUser && latestUser.activeSessionId && latestUser.activeSessionId !== sessionId) {
    session.isRevoked = true;
    session.revokedAt = new Date();
    session.revokedReason = "replaced_by_concurrent_login";
    await session.save();
  }

  return { accessToken, refreshToken, session };
}

export async function registerUser(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{ user: SafeUserDTO; emailSent: boolean }> {
  const existing = await User.findOne({ email: input.email });
  if (existing) {
    throw ApiError.conflict(
      "An account with this email address already exists.",
      "EMAIL_ALREADY_EXISTS"
    );
  }

  const passwordHash = await hashPassword(input.password);
  const studentRole = await Role.findOne({ name: "student" }).select("_id").lean();
  const user = await User.create({
    fullName: input.fullName,
    email: input.email,
    passwordHash,
    role: "student", // Always enforced server-side
    roleId: studentRole ? studentRole._id : null,
    isEmailVerified: false,
    passwordChangedAt: new Date(),
    passwordExpiresAt: computePasswordExpiry(),
  });

  await recordPasswordHistory(user._id as mongoose.Types.ObjectId, passwordHash);
  const { emailSent } = await issueEmailVerificationToken(user);

  return {
    user: toSafeUser(user),
    emailSent,
  };
}

export async function verifyEmailToken(rawToken: string): Promise<{ user: SafeUserDTO }> {
  const tokenHash = hashToken(rawToken);
  const record = await EmailVerificationToken.findOne({ tokenHash });

  if (!record) {
    throw ApiError.badRequest(
      "This verification link is invalid. Please request a new one.",
      undefined,
      "INVALID_VERIFICATION_TOKEN"
    );
  }

  if (record.usedAt) {
    throw ApiError.badRequest(
      "This verification link has already been used.",
      undefined,
      "VERIFICATION_TOKEN_USED"
    );
  }

  if (record.expiresAt.getTime() <= Date.now()) {
    throw ApiError.badRequest(
      "This verification link has expired. Please request a new one.",
      undefined,
      "VERIFICATION_TOKEN_EXPIRED"
    );
  }

  const user = await User.findById(record.userId);
  if (!user) {
    throw ApiError.notFound("Associated user account not found.", "USER_NOT_FOUND");
  }

  if (user.isEmailVerified) {
    record.usedAt = new Date();
    await record.save();
    throw ApiError.badRequest(
      "This email address is already verified. You can sign in now.",
      undefined,
      "EMAIL_ALREADY_VERIFIED"
    );
  }

  user.isEmailVerified = true;
  user.emailVerifiedAt = new Date();
  await user.save();

  record.usedAt = new Date();
  await record.save();

  await EmailVerificationToken.updateMany(
    { userId: user._id, usedAt: null },
    { $set: { usedAt: new Date() } }
  );

  return { user: toSafeUser(user) };
}

export async function resendVerificationEmail(email: string): Promise<{
  message: string;
}> {
  const genericMessage =
    "If an unverified account matches that email, a verification link has been sent.";
  const user = await User.findOne({ email });

  if (!user || user.isEmailVerified) {
    return { message: genericMessage };
  }

  await issueEmailVerificationToken(user);
  return { message: genericMessage };
}

export async function loginUser(
  input: { email: string; password: string },
  device: DeviceContext
): Promise<{
  user: SafeUserDTO;
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}> {
  const user = await User.findOne({ email: input.email }).select("+passwordHash");

  if (!user || !user.isActive) {
    await recordLoginActivity({
      userId: null,
      emailAttempted: input.email,
      status: "failed",
      failureReason: "invalid_credentials",
      device,
    });
    throw ApiError.unauthorized("Invalid email or password.", "INVALID_CREDENTIALS");
  }

  const now = Date.now();
  if (user.lockUntil && user.lockUntil.getTime() > now) {
    const remainingMinutes = Math.max(1, Math.ceil((user.lockUntil.getTime() - now) / 60_000));
    await recordLoginActivity({
      userId: user._id as mongoose.Types.ObjectId,
      emailAttempted: input.email,
      status: "locked",
      failureReason: "account_temporarily_locked",
      device,
    });
    throw new ApiError(
      423,
      `Account is temporarily locked due to repeated failed login attempts. Try again in ${remainingMinutes} minute${remainingMinutes === 1 ? "" : "s"}.`,
      { code: "ACCOUNT_LOCKED", details: { lockUntil: user.lockUntil.toISOString() } }
    );
  }

  // Atomically clear expired lockout if present
  await User.updateOne(
    { _id: user._id, lockUntil: { $lte: new Date(now) } },
    { $set: { lockUntil: null, failedLoginAttempts: 0 } }
  );

  // Atomically reserve one failed-attempt slot BEFORE running bcrypt,
  // guaranteeing at most AUTH_MAX_FAILED_ATTEMPTS password checks per window even in parallel.
  const reserved = await User.findOneAndUpdate(
    {
      _id: user._id,
      isActive: true,
      $and: [
        { $or: [{ lockUntil: null }, { lockUntil: { $lte: new Date(now) } }] },
        { failedLoginAttempts: { $lt: env.AUTH_MAX_FAILED_ATTEMPTS } },
      ],
    },
    { $inc: { failedLoginAttempts: 1 } },
    { new: true }
  ).select("+passwordHash");

  if (!reserved) {
    const latest = await User.findById(user._id).select("lockUntil").lean();
    const lockUntil = latest?.lockUntil ?? new Date(now + env.AUTH_LOCKOUT_MINUTES * 60_000);
    const remainingMinutes = Math.max(1, Math.ceil((lockUntil.getTime() - now) / 60_000));
    await recordLoginActivity({
      userId: user._id as mongoose.Types.ObjectId,
      emailAttempted: input.email,
      status: "locked",
      failureReason: "account_temporarily_locked",
      device,
    });
    throw new ApiError(
      423,
      `Account is temporarily locked due to repeated failed login attempts. Try again in ${remainingMinutes} minute${remainingMinutes === 1 ? "" : "s"}.`,
      { code: "ACCOUNT_LOCKED", details: { lockUntil: lockUntil.toISOString() } }
    );
  }

  const passwordValid = await verifyPassword(input.password, reserved.passwordHash);
  if (!passwordValid) {
    const triggeredLockout = reserved.failedLoginAttempts >= env.AUTH_MAX_FAILED_ATTEMPTS;
    let lockUntilToReturn: Date | null = null;
    let justLocked = false;

    if (triggeredLockout) {
      const candidateLock = new Date(now + env.AUTH_LOCKOUT_MINUTES * 60_000);
      const lockedDoc = await User.findOneAndUpdate(
        { _id: reserved._id, lockUntil: null },
        { $set: { lockUntil: candidateLock } },
        { new: true }
      ).select("lockUntil");
      if (lockedDoc) {
        justLocked = true;
        lockUntilToReturn = lockedDoc.lockUntil;
      } else {
        const existing = await User.findById(reserved._id).select("lockUntil").lean();
        lockUntilToReturn = existing?.lockUntil ?? candidateLock;
      }
    }

    await recordLoginActivity({
      userId: reserved._id as mongoose.Types.ObjectId,
      emailAttempted: input.email,
      status: triggeredLockout ? "locked" : "failed",
      failureReason: triggeredLockout ? "lockout_threshold_reached" : "invalid_password",
      device,
    });

    if (triggeredLockout) {
      if (justLocked) {
        await createSecurityAlert({
          userId: reserved._id as mongoose.Types.ObjectId,
          email: reserved.email,
          fullName: reserved.fullName,
          type: "multiple_failed_logins",
          severity: "critical",
          title: "Account temporarily locked after failed logins",
          message: `Your PREPORA account was temporarily locked for ${env.AUTH_LOCKOUT_MINUTES} minutes after ${env.AUTH_MAX_FAILED_ATTEMPTS} consecutive failed sign-in attempts.`,
          metadata: { ipAddress: device.ipAddress, deviceName: device.deviceName },
          sendEmailNotification: true,
          emailDetails: [
            { label: "Device", value: device.deviceName },
            { label: "IP Address", value: device.ipAddress },
            { label: "Lockout", value: `${env.AUTH_LOCKOUT_MINUTES} minutes` },
          ],
        });
      }

      throw new ApiError(
        423,
        `Too many failed attempts. Your account has been temporarily locked for ${env.AUTH_LOCKOUT_MINUTES} minutes.`,
        { code: "ACCOUNT_LOCKED", details: { lockUntil: lockUntilToReturn?.toISOString() } }
      );
    }

    throw ApiError.unauthorized("Invalid email or password.", "INVALID_CREDENTIALS");
  }

  if (!reserved.isEmailVerified) {
    await User.updateOne(
      { _id: reserved._id },
      { $set: { failedLoginAttempts: 0, lockUntil: null } }
    );
    await recordLoginActivity({
      userId: reserved._id as mongoose.Types.ObjectId,
      emailAttempted: input.email,
      status: "unverified",
      failureReason: "email_not_verified",
      device,
    });
    throw ApiError.forbidden(
      "Please verify your email address before signing in.",
      "EMAIL_NOT_VERIFIED"
    );
  }

  // Detect new device login (only after the user has at least one prior successful login)
  const priorSuccessCount = await LoginActivity.countDocuments({
    userId: user._id,
    status: "success",
  });
  const knownDeviceCount =
    priorSuccessCount > 0
      ? await Session.countDocuments({
          userId: user._id,
          deviceFingerprint: device.deviceFingerprint,
        })
      : 0;

  // Reset failed attempt tracking on successful login
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.lastLoginAt = new Date();
  user.lastLoginIp = device.ipAddress;
  await user.save();

  const { accessToken, refreshToken, session } = await createSessionWithTokens(user, device);

  await recordLoginActivity({
    userId: user._id as mongoose.Types.ObjectId,
    emailAttempted: user.email,
    status: "success",
    device,
  });

  if (priorSuccessCount > 0 && knownDeviceCount === 0) {
    await createSecurityAlert({
      userId: user._id as mongoose.Types.ObjectId,
      email: user.email,
      fullName: user.fullName,
      type: "new_device_login",
      severity: "warning",
      title: "New device sign-in detected",
      message: `A new sign-in to your PREPORA account occurred from ${device.deviceName}.`,
      metadata: {
        deviceName: device.deviceName,
        browser: device.browser,
        os: device.os,
        ipAddress: device.ipAddress,
      },
      sendEmailNotification: true,
      emailDetails: [
        { label: "Device", value: device.deviceName },
        { label: "OS", value: device.os },
        { label: "Browser", value: device.browser },
        { label: "IP Address", value: device.ipAddress },
      ],
    });
  }

  return {
    user: toSafeUser(user),
    accessToken,
    refreshToken,
    sessionId: session.sessionId,
  };
}

export async function refreshAuthSession(
  rawRefreshToken: string,
  device: DeviceContext
): Promise<{
  user: SafeUserDTO;
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}> {
  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw ApiError.unauthorized("Refresh token is invalid or expired.", "REFRESH_INVALID");
  }

  const session = await Session.findOne({
    sessionId: payload.sid,
    userId: payload.sub,
  }).select("+refreshTokenHash");

  if (!session || session.isRevoked) {
    throw ApiError.unauthorized("Session has been revoked. Please sign in again.", "SESSION_REVOKED");
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    session.isRevoked = true;
    session.revokedAt = new Date();
    session.revokedReason = "expired";
    await session.save();
    throw ApiError.unauthorized("Session expired. Please sign in again.", "SESSION_EXPIRED");
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    throw ApiError.unauthorized("Account is inactive or unavailable.", "ACCOUNT_INACTIVE");
  }

  // Enforce single authoritative active session across devices on refresh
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

  const incomingHash = hashToken(rawRefreshToken);
  if (!timingSafeEqualHex(incomingHash, session.refreshTokenHash)) {
    // Possible refresh token reuse / theft — immediately revoke session and alert user
    session.isRevoked = true;
    session.revokedAt = new Date();
    session.revokedReason = "refresh_token_reuse_detected";
    await session.save();

    await createSecurityAlert({
      userId: user._id as mongoose.Types.ObjectId,
      email: user.email,
      fullName: user.fullName,
      type: "suspicious_login",
      severity: "critical",
      title: "Suspicious session token reuse detected",
      message:
        "A revoked or outdated refresh token was presented. The affected session was terminated immediately for your protection.",
      metadata: { ipAddress: device.ipAddress, deviceName: device.deviceName },
      sendEmailNotification: true,
      emailDetails: [
        { label: "Device", value: device.deviceName },
        { label: "IP Address", value: device.ipAddress },
      ],
    });

    throw ApiError.unauthorized(
      "Session security check failed. Please sign in again.",
      "TOKEN_REUSE_DETECTED"
    );
  }

  // Rotate refresh token + mint fresh access token
  const newJti = generateSecureToken(16);
  const newRefreshToken = signRefreshToken({
    sub: String(user._id),
    sid: session.sessionId,
    jti: newJti,
  });
  const newAccessToken = signAccessToken({
    sub: String(user._id),
    sid: session.sessionId,
    role: user.role,
  });

  session.refreshTokenHash = hashToken(newRefreshToken);
  session.lastActiveAt = new Date();
  session.ipAddress = device.ipAddress;
  session.expiresAt = new Date(
    Date.now() + parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 86_400_000)
  );
  await session.save();

  return {
    user: toSafeUser(user),
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    sessionId: session.sessionId,
  };
}

export async function logoutSession(sessionId: string | undefined): Promise<void> {
  if (!sessionId) return;
  await Promise.all([
    Session.findOneAndUpdate(
      { sessionId, isRevoked: false },
      {
        $set: {
          isRevoked: true,
          revokedAt: new Date(),
          revokedReason: "user_logout",
        },
      }
    ),
    User.updateOne({ activeSessionId: sessionId }, { $set: { activeSessionId: null } }),
  ]);
}

export async function requestPasswordReset(
  email: string,
  ipAddress: string
): Promise<{ message: string }> {
  const genericMessage =
    "If an account exists with that email address, we have sent a password reset link.";

  const user = await User.findOne({ email });
  if (!user || !user.isActive) {
    return { message: genericMessage };
  }

  await PasswordResetToken.updateMany(
    { userId: user._id, usedAt: null },
    { $set: { usedAt: new Date() } }
  );

  const rawToken = generateSecureToken(32);
  const expiresAt = new Date(Date.now() + env.PASSWORD_RESET_EXPIRES_MINUTES * 60_000);

  await PasswordResetToken.create({
    userId: user._id,
    tokenHash: hashToken(rawToken),
    expiresAt,
    requestedIp: ipAddress,
  });

  const resetUrl = `${env.primaryFrontendUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
  await sendPasswordResetEmail({
    to: user.email,
    fullName: user.fullName,
    resetUrl,
    expiresInMinutes: env.PASSWORD_RESET_EXPIRES_MINUTES,
  });

  await createSecurityAlert({
    userId: user._id as mongoose.Types.ObjectId,
    email: user.email,
    fullName: user.fullName,
    type: "password_reset_requested",
    severity: "info",
    title: "Password reset requested",
    message: "A password reset link was requested for your PREPORA account.",
    metadata: { ipAddress },
    sendEmailNotification: false,
  });

  return { message: genericMessage };
}

export async function resetPasswordWithToken(
  rawToken: string,
  newPassword: string,
  device: DeviceContext
): Promise<void> {
  const record = await PasswordResetToken.findOne({ tokenHash: hashToken(rawToken) });

  if (!record) {
    throw ApiError.badRequest(
      "This password reset link is invalid.",
      undefined,
      "INVALID_RESET_TOKEN"
    );
  }

  if (record.usedAt) {
    throw ApiError.badRequest(
      "This password reset link has already been used.",
      undefined,
      "RESET_TOKEN_USED"
    );
  }

  if (record.expiresAt.getTime() <= Date.now()) {
    throw ApiError.badRequest(
      "This password reset link has expired. Please request a new one.",
      undefined,
      "RESET_TOKEN_EXPIRED"
    );
  }

  const user = await User.findById(record.userId).select("+passwordHash");
  if (!user) {
    throw ApiError.notFound("Account not found.", "USER_NOT_FOUND");
  }

  if (
    (await verifyPassword(newPassword, user.passwordHash)) ||
    (await isPasswordReused(user._id as mongoose.Types.ObjectId, newPassword))
  ) {
    throw ApiError.badRequest(
      "Please choose a password you have not used recently.",
      undefined,
      "PASSWORD_REUSED"
    );
  }

  const newHash = await hashPassword(newPassword);
  user.passwordHash = newHash;
  user.passwordChangedAt = new Date();
  user.passwordExpiresAt = computePasswordExpiry();
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  await user.save();

  await recordPasswordHistory(user._id as mongoose.Types.ObjectId, newHash);

  // Mark this and any other outstanding reset tokens used
  await PasswordResetToken.updateMany(
    { userId: user._id, usedAt: null },
    { $set: { usedAt: new Date() } }
  );

  // Invalidate ALL active sessions after password reset
  await Promise.all([
    Session.updateMany(
      { userId: user._id, isRevoked: false },
      {
        $set: {
          isRevoked: true,
          revokedAt: new Date(),
          revokedReason: "password_reset",
        },
      }
    ),
    User.updateOne({ _id: user._id }, { $set: { activeSessionId: null } }),
  ]);

  await createSecurityAlert({
    userId: user._id as mongoose.Types.ObjectId,
    email: user.email,
    fullName: user.fullName,
    type: "password_reset_completed",
    severity: "warning",
    title: "Password reset completed",
    message:
      "Your password was reset successfully and all previous active sessions have been signed out.",
    metadata: { ipAddress: device.ipAddress, deviceName: device.deviceName },
    sendEmailNotification: true,
    emailDetails: [
      { label: "Device", value: device.deviceName },
      { label: "IP Address", value: device.ipAddress },
    ],
  });
}

export async function changeAuthenticatedPassword(params: {
  userId: string;
  currentSessionId: string;
  currentPassword: string;
  newPassword: string;
  revokeOtherSessions: boolean;
  device: DeviceContext;
}): Promise<{ revokedSessionsCount: number; user: SafeUserDTO }> {
  const user = await User.findById(params.userId).select("+passwordHash");
  if (!user) {
    throw ApiError.notFound("User not found.", "USER_NOT_FOUND");
  }

  const matchesCurrent = await verifyPassword(params.currentPassword, user.passwordHash);
  if (!matchesCurrent) {
    throw ApiError.badRequest(
      "Your current password is incorrect.",
      undefined,
      "CURRENT_PASSWORD_INVALID"
    );
  }

  if (
    params.currentPassword === params.newPassword ||
    (await isPasswordReused(user._id as mongoose.Types.ObjectId, params.newPassword))
  ) {
    throw ApiError.badRequest(
      "Please choose a new password that you have not used recently.",
      undefined,
      "PASSWORD_REUSED"
    );
  }

  const newHash = await hashPassword(params.newPassword);
  user.passwordHash = newHash;
  user.passwordChangedAt = new Date();
  user.passwordExpiresAt = computePasswordExpiry();
  await user.save();

  await recordPasswordHistory(user._id as mongoose.Types.ObjectId, newHash);

  let revokedSessionsCount = 0;
  if (params.revokeOtherSessions) {
    const result = await Session.updateMany(
      {
        userId: user._id,
        sessionId: { $ne: params.currentSessionId },
        isRevoked: false,
      },
      {
        $set: {
          isRevoked: true,
          revokedAt: new Date(),
          revokedReason: "password_changed",
        },
      }
    );
    revokedSessionsCount = result.modifiedCount;
  }

  await createSecurityAlert({
    userId: user._id as mongoose.Types.ObjectId,
    email: user.email,
    fullName: user.fullName,
    type: "password_changed",
    severity: "info",
    title: "Password changed",
    message: params.revokeOtherSessions
      ? `Your PREPORA password was updated and ${revokedSessionsCount} other session(s) were revoked.`
      : "Your PREPORA password was updated.",
    metadata: { ipAddress: params.device.ipAddress, deviceName: params.device.deviceName },
    sendEmailNotification: true,
    emailDetails: [
      { label: "Device", value: params.device.deviceName },
      { label: "IP Address", value: params.device.ipAddress },
    ],
  });

  return { revokedSessionsCount, user: toSafeUser(user) };
}

export async function listActiveSessions(userId: string, currentSessionId: string) {
  const sessions = await Session.find({
    userId,
    isRevoked: false,
    expiresAt: { $gt: new Date() },
  }).sort({ lastActiveAt: -1 });

  return sessions.map((s) => ({
    sessionId: s.sessionId,
    deviceName: s.deviceName,
    deviceType: s.deviceType,
    browser: s.browser,
    os: s.os,
    ipAddress: s.ipAddress,
    createdAt: s.createdAt.toISOString(),
    lastActiveAt: s.lastActiveAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
    isCurrent: s.sessionId === currentSessionId,
  }));
}

export async function revokeSingleSession(
  user: IUser,
  sessionIdToRevoke: string,
  currentSessionId: string
): Promise<{ isCurrentRevoked: boolean }> {
  const session = await Session.findOne({
    userId: user._id,
    sessionId: sessionIdToRevoke,
    isRevoked: false,
  });

  if (!session) {
    throw ApiError.notFound("Active session not found.", "SESSION_NOT_FOUND");
  }

  session.isRevoked = true;
  session.revokedAt = new Date();
  session.revokedReason =
    sessionIdToRevoke === currentSessionId ? "user_logout" : "user_terminated_session";
  await Promise.all([
    session.save(),
    User.updateOne(
      { _id: user._id, activeSessionId: sessionIdToRevoke },
      { $set: { activeSessionId: null } }
    ),
  ]);

  const isCurrentRevoked = sessionIdToRevoke === currentSessionId;
  if (!isCurrentRevoked) {
    await createSecurityAlert({
      userId: user._id as mongoose.Types.ObjectId,
      email: user.email,
      fullName: user.fullName,
      type: "session_terminated",
      severity: "info",
      title: "Session terminated",
      message: `You terminated an active session on ${session.deviceName}.`,
      metadata: { deviceName: session.deviceName, ipAddress: session.ipAddress },
      sendEmailNotification: false,
    });
  }

  return { isCurrentRevoked };
}

export async function revokeOtherSessions(
  user: IUser,
  currentSessionId: string
): Promise<{ revokedCount: number }> {
  const result = await Session.updateMany(
    {
      userId: user._id,
      sessionId: { $ne: currentSessionId },
      isRevoked: false,
    },
    {
      $set: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: "user_terminated_all_other_sessions",
      },
    }
  );

  if (result.modifiedCount > 0) {
    await createSecurityAlert({
      userId: user._id as mongoose.Types.ObjectId,
      email: user.email,
      fullName: user.fullName,
      type: "session_terminated",
      severity: "info",
      title: "All other sessions terminated",
      message: `You signed out ${result.modifiedCount} other active session(s).`,
      sendEmailNotification: false,
    });
  }

  return { revokedCount: result.modifiedCount };
}

export async function getLoginHistory(userId: string, page: number, limit: number) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    LoginActivity.find({ userId }).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).lean(),
    LoginActivity.countDocuments({ userId }),
  ]);

  return {
    items: items.map((entry) => ({
      id: String(entry._id),
      emailAttempted: entry.emailAttempted,
      status: entry.status,
      failureReason: entry.failureReason,
      ipAddress: entry.ipAddress,
      deviceName: entry.deviceName,
      browser: entry.browser,
      os: entry.os,
      createdAt: entry.createdAt.toISOString(),
    })),
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function getSecurityAlerts(userId: string, page: number, limit: number) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));
  const skip = (safePage - 1) * safeLimit;

  const [items, total, unreadCount] = await Promise.all([
    SecurityAlert.find({ userId }).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).lean(),
    SecurityAlert.countDocuments({ userId }),
    SecurityAlert.countDocuments({ userId, isRead: false }),
  ]);

  return {
    items: items.map((alert) => ({
      id: String(alert._id),
      type: alert.type,
      severity: alert.severity,
      title: alert.title,
      message: alert.message,
      metadata: alert.metadata ?? null,
      isRead: alert.isRead,
      readAt: alert.readAt ? alert.readAt.toISOString() : null,
      emailSent: alert.emailSent,
      createdAt: alert.createdAt.toISOString(),
    })),
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      unreadCount,
    },
  };
}

export async function markSecurityAlertRead(userId: string, alertId: string) {
  const alert = await SecurityAlert.findOneAndUpdate(
    { _id: alertId, userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  );

  if (!alert) {
    throw ApiError.notFound("Security alert not found.", "ALERT_NOT_FOUND");
  }

  return {
    id: String(alert._id),
    isRead: alert.isRead,
    readAt: alert.readAt ? alert.readAt.toISOString() : null,
  };
}
