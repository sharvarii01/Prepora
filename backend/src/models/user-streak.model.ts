import mongoose, { type Document, Schema } from "mongoose";

export interface IUserStreak extends Document {
  userId: mongoose.Types.ObjectId;
  currentStreak: number;
  longestStreak: number;
  lastActiveDay: string | null;
  weeklyPeriodKey: string;
  weeklyCompletedCount: number;
  weeklyGoal: number;
  totalXp: number;
  level: number;
  totalChallengesCompleted: number;
  totalScoreSum: number;
  averageScore: number;
  updatedAt: Date;
}

const userStreakSchema = new Schema<IUserStreak>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    currentStreak: { type: Number, default: 0, min: 0 },
    longestStreak: { type: Number, default: 0, min: 0 },
    lastActiveDay: { type: String, default: null },
    weeklyPeriodKey: { type: String, default: "" },
    weeklyCompletedCount: { type: Number, default: 0, min: 0 },
    weeklyGoal: { type: Number, default: 5, min: 1, max: 50 },
    totalXp: { type: Number, default: 0, min: 0 },
    level: { type: Number, default: 1, min: 1 },
    totalChallengesCompleted: { type: Number, default: 0, min: 0 },
    totalScoreSum: { type: Number, default: 0, min: 0 },
    averageScore: { type: Number, default: 0, min: 0, max: 100 },
  },
  {
    timestamps: true,
    collection: "user_streaks",
  }
);

export const UserStreak =
  (mongoose.models.UserStreak as mongoose.Model<IUserStreak> | undefined) ??
  mongoose.model<IUserStreak>("UserStreak", userStreakSchema);
