import mongoose, { type Document, Schema } from "mongoose";

export interface IChallengeSubmission extends Document {
  challengeId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  responseText: string;
  timeTakenSeconds: number;
  status: "pending" | "evaluated";
  submittedAt: Date;
}

const challengeSubmissionSchema = new Schema<IChallengeSubmission>(
  {
    challengeId: { type: Schema.Types.ObjectId, ref: "Challenge", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    responseText: { type: String, required: true, trim: true, maxlength: 8000 },
    timeTakenSeconds: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ["pending", "evaluated"], default: "pending" },
    submittedAt: { type: Date, default: () => new Date() },
  },
  {
    timestamps: false,
    collection: "submissions",
  }
);

// Hard database guarantee preventing duplicate submissions per user per challenge
challengeSubmissionSchema.index({ challengeId: 1, userId: 1 }, { unique: true });

export const ChallengeSubmission =
  (mongoose.models.ChallengeSubmission as mongoose.Model<IChallengeSubmission> | undefined) ??
  mongoose.model<IChallengeSubmission>("ChallengeSubmission", challengeSubmissionSchema);
