import mongoose, { type Document, Schema } from "mongoose";

export type AuditOutcome = "success" | "denied" | "failure";

export interface IAuditLog extends Document {
  actorId: mongoose.Types.ObjectId | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  outcome: AuditOutcome;
  details?: Record<string, unknown>;
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    actorEmail: {
      type: String,
      default: "anonymous",
      maxlength: 254,
    },
    actorRole: {
      type: String,
      default: "none",
      maxlength: 40,
    },
    action: {
      type: String,
      required: true,
      index: true,
      maxlength: 80,
    },
    resourceType: {
      type: String,
      required: true,
      index: true,
      maxlength: 60,
    },
    resourceId: {
      type: String,
      default: null,
      maxlength: 120,
    },
    outcome: {
      type: String,
      enum: ["success", "denied", "failure"],
      required: true,
      default: "success",
      index: true,
    },
    details: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    ipAddress: {
      type: String,
      default: "unknown",
      maxlength: 64,
    },
    userAgent: {
      type: String,
      default: "",
      maxlength: 512,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "audit_logs",
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ outcome: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

export const AuditLog =
  (mongoose.models.AuditLog as mongoose.Model<IAuditLog> | undefined) ??
  mongoose.model<IAuditLog>("AuditLog", auditLogSchema);
