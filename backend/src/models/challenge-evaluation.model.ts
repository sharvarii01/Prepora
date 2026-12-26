import mongoose, { type Document, Schema } from "mongoose";

export interface IChallengeEvaluation extends Document {
  submissionId: mongoose.Types.ObjectId;
  challengeId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  correctness: number;
  technicalUnderstanding: number;
  problemSolving: number;
  responseQuality: number;
  communication: number;
  overallScore: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  xpAwarded: number;
  xpBreakdown: {
    baseXp: number;
    difficultyMultiplier: number;
    scoreFactor: number;
    streakBonus: number;
  };
  evaluatedByProvider: "groq" | "google-gemini";
  evaluatedAt: Date;
}

const challengeEvaluationSchema = new Schema<IChallengeEvaluation>(
  {
    submissionId: {
      type: Schema.Types.ObjectId,
      ref: "ChallengeSubmission",
      required: true,
      unique: true,
    },
    challengeId: { type: Schema.Types.ObjectId, ref: "Challenge", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    correctness: { type: Number, required: true, min: 0, max: 100 },
    technicalUnderstanding: { type: Number, required: true, min: 0, max: 100 },
    problemSolving: { type: Number, required: true, min: 0, max: 100 },
    responseQuality: { type: Number, required: true, min: 0, max: 100 },
    communication: { type: Number, required: true, min: 0, max: 100 },
    overallScore: { type: Number, required: true, min: 0, max: 100 },
    feedback: { type: String, required: true, maxlength: 1500 },
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },
    xpAwarded: { type: Number, required: true, min: 0 },
    xpBreakdown: {
      baseXp: { type: Number, required: true },
      difficultyMultiplier: { type: Number, required: true },
      scoreFactor: { type: Number, required: true },
      streakBonus: { type: Number, required: true },
    },
    evaluatedByProvider: { type: String, enum: ["groq", "google-gemini"], required: true },
    evaluatedAt: { type: Date, default: () => new Date() },
  },
  {
    timestamps: false,
    collection: "challenge_evaluations",
  }
);

challengeEvaluationSchema.index({ userId: 1, evaluatedAt: -1 });

export const ChallengeEvaluation =
  (mongoose.models.ChallengeEvaluation as mongoose.Model<IChallengeEvaluation> | undefined) ??
  mongoose.model<IChallengeEvaluation>("ChallengeEvaluation", challengeEvaluationSchema);
