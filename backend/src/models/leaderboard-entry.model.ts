import mongoose, { type Document, Schema } from "mongoose";

export type LeaderboardScope = "global" | "weekly" | "monthly" | "category";

export interface ILeaderboardEntry extends Document {
  userId: mongoose.Types.ObjectId;
  scope: LeaderboardScope;
  periodKey: string;
  category: string;
  totalXp: number;
  challengesCompleted: number;
  totalScoreSum: number;
  averageScore: number;
  currentStreak: number;
  level: number;
  lastUpdatedAt: Date;
}

const leaderboardEntrySchema = new Schema<ILeaderboardEntry>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    scope: {
      type: String,
      enum: ["global", "weekly", "monthly", "category"],
      required: true,
      index: true,
    },
    periodKey: { type: String, required: true, index: true },
    category: { type: String, default: "all", index: true },
    totalXp: { type: Number, default: 0, min: 0 },
    challengesCompleted: { type: Number, default: 0, min: 0 },
    totalScoreSum: { type: Number, default: 0, min: 0 },
    averageScore: { type: Number, default: 0, min: 0, max: 100 },
    currentStreak: { type: Number, default: 0, min: 0 },
    level: { type: Number, default: 1, min: 1 },
    lastUpdatedAt: { type: Date, default: () => new Date() },
  },
  {
    timestamps: false,
    collection: "leaderboards",
  }
);

leaderboardEntrySchema.index(
  { userId: 1, scope: 1, periodKey: 1, category: 1 },
  { unique: true }
);
leaderboardEntrySchema.index({
  scope: 1,
  periodKey: 1,
  category: 1,
  totalXp: -1,
  averageScore: -1,
});

export const LeaderboardEntry =
  (mongoose.models.LeaderboardEntry as mongoose.Model<ILeaderboardEntry> | undefined) ??
  mongoose.model<ILeaderboardEntry>("LeaderboardEntry", leaderboardEntrySchema);
