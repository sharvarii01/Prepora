import mongoose, { type Document, Schema } from "mongoose";

export interface IUserAchievement extends Document {
  userId: mongoose.Types.ObjectId;
  achievementId: mongoose.Types.ObjectId;
  achievementKey: string;
  unlockedAt: Date;
}

const userAchievementSchema = new Schema<IUserAchievement>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    achievementId: { type: Schema.Types.ObjectId, ref: "Achievement", required: true },
    achievementKey: { type: String, required: true, index: true },
    unlockedAt: { type: Date, default: () => new Date() },
  },
  {
    timestamps: false,
    collection: "user_achievements",
  }
);

userAchievementSchema.index({ userId: 1, achievementId: 1 }, { unique: true });

export const UserAchievement =
  (mongoose.models.UserAchievement as mongoose.Model<IUserAchievement> | undefined) ??
  mongoose.model<IUserAchievement>("UserAchievement", userAchievementSchema);
