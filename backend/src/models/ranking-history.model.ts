import mongoose, { type Document, Schema } from "mongoose";

export interface IRankingHistory extends Document {
  userId: mongoose.Types.ObjectId;
  scope: "global" | "weekly" | "monthly";
  periodKey: string;
  rank: number;
  totalXp: number;
  averageScore: number;
  challengesCompleted: number;
  recordedAt: Date;
}

const rankingHistorySchema = new Schema<IRankingHistory>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    scope: { type: String, enum: ["global", "weekly", "monthly"], required: true },
    periodKey: { type: String, required: true },
    rank: { type: Number, required: true, min: 1 },
    totalXp: { type: Number, required: true, min: 0 },
    averageScore: { type: Number, required: true, min: 0, max: 100 },
    challengesCompleted: { type: Number, required: true, min: 0 },
    recordedAt: { type: Date, default: () => new Date() },
  },
  {
    timestamps: false,
    collection: "ranking_history",
  }
);

rankingHistorySchema.index({ userId: 1, scope: 1, recordedAt: -1 });

export const RankingHistory =
  (mongoose.models.RankingHistory as mongoose.Model<IRankingHistory> | undefined) ??
  mongoose.model<IRankingHistory>("RankingHistory", rankingHistorySchema);
