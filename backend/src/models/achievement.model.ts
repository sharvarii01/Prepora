import mongoose, { type Document, Schema } from "mongoose";

export interface IAchievement extends Document {
  key: string;
  name: string;
  description: string;
  icon: string;
  rarity: "common" | "rare" | "epic";
  criteriaLabel: string;
  xpReward: number;
  createdAt: Date;
}

const achievementSchema = new Schema<IAchievement>(
  {
    key: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 240 },
    icon: { type: String, required: true, default: "award" },
    rarity: { type: String, enum: ["common", "rare", "epic"], default: "common" },
    criteriaLabel: { type: String, required: true, maxlength: 140 },
    xpReward: { type: Number, default: 25, min: 0 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "achievements",
  }
);

export const Achievement =
  (mongoose.models.Achievement as mongoose.Model<IAchievement> | undefined) ??
  mongoose.model<IAchievement>("Achievement", achievementSchema);
