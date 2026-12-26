import mongoose, { type Document, Schema } from "mongoose";

export interface IRole extends Document {
  name: string;
  displayName: string;
  description: string;
  isSystem: boolean;
  hierarchyLevel: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const roleSchema = new Schema<IRole>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 2,
      maxlength: 40,
      match: /^[a-z0-9_-]+$/,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
    hierarchyLevel: {
      type: Number,
      required: true,
      default: 10,
      min: 1,
      max: 100,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "roles",
  }
);

export const Role =
  (mongoose.models.Role as mongoose.Model<IRole> | undefined) ??
  mongoose.model<IRole>("Role", roleSchema);
