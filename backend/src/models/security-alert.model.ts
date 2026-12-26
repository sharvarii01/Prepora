import mongoose, { type Document, Schema } from "mongoose";

export type SecurityAlertType =
  | "new_device_login"
  | "multiple_failed_logins"
  | "password_changed"
  | "password_reset_requested"
  | "password_reset_completed"
  | "suspicious_login"
  | "session_terminated";

export type SecurityAlertSeverity = "info" | "warning" | "critical";

export interface ISecurityAlert extends Document {
  userId: mongoose.Types.ObjectId;
  type: SecurityAlertType;
  severity: SecurityAlertSeverity;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  isRead: boolean;
  readAt: Date | null;
  emailSent: boolean;
  createdAt: Date;
}

const securityAlertSchema = new Schema<ISecurityAlert>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        "new_device_login",
        "multiple_failed_logins",
        "password_changed",
        "password_reset_requested",
        "password_reset_completed",
        "suspicious_login",
        "session_terminated",
      ],
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ["info", "warning", "critical"],
      required: true,
      default: "info",
    },
    title: {
      type: String,
      required: true,
      maxlength: 140,
    },
    message: {
      type: String,
      required: true,
      maxlength: 500,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    emailSent: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "security_alerts",
  }
);

securityAlertSchema.index({ userId: 1, createdAt: -1 });
securityAlertSchema.index({ userId: 1, isRead: 1 });

export const SecurityAlert =
  (mongoose.models.SecurityAlert as mongoose.Model<ISecurityAlert> | undefined) ??
  mongoose.model<ISecurityAlert>("SecurityAlert", securityAlertSchema);
