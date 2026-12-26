import mongoose, { type Document, Schema } from "mongoose";

export type LoginActivityStatus = "success" | "failed" | "locked" | "unverified";

export interface ILoginActivity extends Document {
  userId: mongoose.Types.ObjectId | null;
  emailAttempted: string;
  status: LoginActivityStatus;
  failureReason: string | null;
  ipAddress: string;
  deviceName: string;
  browser: string;
  os: string;
  userAgent: string;
  createdAt: Date;
}

const loginActivitySchema = new Schema<ILoginActivity>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    emailAttempted: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    status: {
      type: String,
      enum: ["success", "failed", "locked", "unverified"],
      required: true,
      index: true,
    },
    failureReason: {
      type: String,
      default: null,
      maxlength: 160,
    },
    ipAddress: {
      type: String,
      required: true,
      maxlength: 64,
    },
    deviceName: {
      type: String,
      required: true,
      maxlength: 120,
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
    userAgent: {
      type: String,
      default: "",
      maxlength: 512,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "login_activities",
  }
);

loginActivitySchema.index({ userId: 1, createdAt: -1 });
loginActivitySchema.index({ emailAttempted: 1, createdAt: -1 });

export const LoginActivity =
  (mongoose.models.LoginActivity as mongoose.Model<ILoginActivity> | undefined) ??
  mongoose.model<ILoginActivity>("LoginActivity", loginActivitySchema);
