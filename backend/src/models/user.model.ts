import mongoose, { type Document, Schema } from "mongoose";
import { env } from "../config/env";

export type UserRole = "student" | "mentor" | "administrator" | (string & {});

export interface IUser extends Document {
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  roleId: mongoose.Types.ObjectId | null;
  isEmailVerified: boolean;
  emailVerifiedAt: Date | null;
  failedLoginAttempts: number;
  lockUntil: Date | null;
  passwordChangedAt: Date;
  passwordExpiresAt: Date | null;
  lastLoginAt: Date | null;
  lastLoginIp: string | null;
  activeSessionId: string | null;
  sessionVersion: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SafeUserDTO {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isEmailVerified: boolean;
  emailVerifiedAt: string | null;
  passwordChangedAt: string;
  passwordExpiresAt: string | null;
  isPasswordExpired: boolean;
  lastLoginAt: string | null;
  isActive: boolean;
  createdAt: string;
}

const userSchema = new Schema<IUser>(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      lowercase: true,
      trim: true,
      default: "student",
      required: true,
      maxlength: 40,
    },
    roleId: {
      type: Schema.Types.ObjectId,
      ref: "Role",
      default: null,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerifiedAt: {
      type: Date,
      default: null,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
    passwordChangedAt: {
      type: Date,
      default: () => new Date(),
    },
    passwordExpiresAt: {
      type: Date,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    lastLoginIp: {
      type: String,
      default: null,
    },
    activeSessionId: {
      type: String,
      default: null,
    },
    sessionVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "users",
  }
);

userSchema.index({ role: 1 });
userSchema.index({ roleId: 1 });
userSchema.index({ lockUntil: 1 });

export function getEffectivePasswordExpiry(user: IUser): Date | null {
  if (user.passwordExpiresAt) return user.passwordExpiresAt;
  if (env.PASSWORD_EXPIRY_DAYS <= 0) return null;
  const base = user.passwordChangedAt ?? user.createdAt;
  if (!base) return null;
  return new Date(base.getTime() + env.PASSWORD_EXPIRY_DAYS * 86_400_000);
}

export function isUserPasswordExpired(user: IUser): boolean {
  const effective = getEffectivePasswordExpiry(user);
  return Boolean(effective && effective.getTime() <= Date.now());
}

export function toSafeUser(user: IUser): SafeUserDTO {
  const effectiveExpiry = getEffectivePasswordExpiry(user);
  const isPasswordExpired = Boolean(effectiveExpiry && effectiveExpiry.getTime() <= Date.now());

  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
    passwordChangedAt: user.passwordChangedAt.toISOString(),
    passwordExpiresAt: effectiveExpiry ? effectiveExpiry.toISOString() : null,
    isPasswordExpired,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
  };
}

export const User =
  (mongoose.models.User as mongoose.Model<IUser> | undefined) ??
  mongoose.model<IUser>("User", userSchema);
