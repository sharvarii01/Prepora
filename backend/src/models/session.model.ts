import mongoose, { type Document, Schema } from "mongoose";

export interface ISession extends Document {
  userId: mongoose.Types.ObjectId;
  sessionId: string;
  sessionVersion: number;
  refreshTokenHash: string;
  deviceFingerprint: string;
  deviceName: string;
  deviceType: string;
  browser: string;
  os: string;
  ipAddress: string;
  lastActiveAt: Date;
  expiresAt: Date;
  isRevoked: boolean;
  revokedAt: Date | null;
  revokedReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    sessionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    sessionVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
    refreshTokenHash: {
      type: String,
      required: true,
      select: false,
    },
    deviceFingerprint: {
      type: String,
      required: true,
      index: true,
    },
    deviceName: {
      type: String,
      required: true,
      maxlength: 120,
    },
    deviceType: {
      type: String,
      default: "desktop",
      maxlength: 40,
    },
    browser: {
      type: String,
      required: true,
      maxlength: 80,
    },
    os: {
      type: String,
      required: true,
      maxlength: 80,
    },
    ipAddress: {
      type: String,
      required: true,
      maxlength: 64,
    },
    lastActiveAt: {
      type: Date,
      default: () => new Date(),
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    isRevoked: {
      type: Boolean,
      default: false,
      index: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedReason: {
      type: String,
      default: null,
      maxlength: 120,
    },
  },
  {
    timestamps: true,
    collection: "sessions",
  }
);

sessionSchema.index({ userId: 1, isRevoked: 1, lastActiveAt: -1 });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Session =
  (mongoose.models.Session as mongoose.Model<ISession> | undefined) ??
  mongoose.model<ISession>("Session", sessionSchema);
