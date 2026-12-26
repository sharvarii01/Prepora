import mongoose, { type Document, Schema } from "mongoose";
import type { InterviewDifficulty } from "./interview.model";

export const CHALLENGE_CATEGORIES = [
  "hr",
  "technical",
  "aptitude",
  "domain_specific",
  "dsa",
  "communication",
] as const;

export type ChallengeCategory = (typeof CHALLENGE_CATEGORIES)[number];

export const CHALLENGE_CATEGORY_LABELS: Record<ChallengeCategory, string> = {
  hr: "HR",
  technical: "Technical",
  aptitude: "Aptitude",
  domain_specific: "Domain-Specific",
  dsa: "DSA",
  communication: "Communication Skills",
};

export const CHALLENGE_CADENCES = ["daily", "weekly", "custom"] as const;
export type ChallengeCadence = (typeof CHALLENGE_CADENCES)[number];

export interface IChallenge extends Document {
  title: string;
  description: string;
  promptText: string;
  category: ChallengeCategory;
  cadence: ChallengeCadence;
  difficulty: InterviewDifficulty;
  baseXp: number;
  expectedKeyPoints: string[];
  periodKey: string;
  startsAt: Date;
  deadlineAt: Date;
  participantCount: number;
  createdByType: "ai" | "admin";
  createdByUserId: mongoose.Types.ObjectId | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const challengeSchema = new Schema<IChallenge>(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, required: true, trim: true, maxlength: 400 },
    promptText: { type: String, required: true, trim: true, maxlength: 3000 },
    category: { type: String, enum: CHALLENGE_CATEGORIES, required: true, index: true },
    cadence: { type: String, enum: CHALLENGE_CADENCES, required: true, index: true },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
    },
    baseXp: { type: Number, required: true, min: 10, max: 500 },
    expectedKeyPoints: { type: [String], default: [], select: false },
    periodKey: { type: String, required: true, index: true },
    startsAt: { type: Date, default: () => new Date() },
    deadlineAt: { type: Date, required: true, index: true },
    participantCount: { type: Number, default: 0, min: 0 },
    createdByType: { type: String, enum: ["ai", "admin"], default: "ai" },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    collection: "challenges",
  }
);

challengeSchema.index({ cadence: 1, periodKey: 1, category: 1 });
// M6: Prevent concurrent duplicate AI-generated daily/weekly challenges per category & period
challengeSchema.index(
  { cadence: 1, periodKey: 1, category: 1 },
  {
    unique: true,
    name: "unique_system_period_challenge",
    partialFilterExpression: {
      createdByType: "ai",
      cadence: { $in: ["daily", "weekly"] },
    },
  }
);
challengeSchema.index({ createdAt: -1 });

export const Challenge =
  (mongoose.models.Challenge as mongoose.Model<IChallenge> | undefined) ??
  mongoose.model<IChallenge>("Challenge", challengeSchema);
