import mongoose, { type Document, Schema } from "mongoose";

export type PermissionCategory =
  | "dashboard"
  | "users"
  | "interviews"
  | "reports"
  | "mentorship"
  | "challenges"
  | "platform"
  | "rbac"
  | "audit";

export interface IPermission extends Document {
  key: string;
  name: string;
  category: PermissionCategory;
  description: string;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const permissionSchema = new Schema<IPermission>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 64,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    category: {
      type: String,
      enum: [
        "dashboard",
        "users",
        "interviews",
        "reports",
        "mentorship",
        "challenges",
        "platform",
        "rbac",
        "audit",
      ],
      required: true,
      index: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 240,
    },
    isSystem: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "permissions",
  }
);

export const Permission =
  (mongoose.models.Permission as mongoose.Model<IPermission> | undefined) ??
  mongoose.model<IPermission>("Permission", permissionSchema);
