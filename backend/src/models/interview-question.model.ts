import mongoose, { type Document, Schema } from "mongoose";
import type { InterviewDifficulty } from "./interview.model";

export type QuestionStatus = "pending" | "answered" | "skipped";

export interface IInterviewQuestion extends Document {
  interviewId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  questionNumber: number;
  domain: string;
  concept: string;
  difficulty: InterviewDifficulty;
  questionText: string;
  isFollowUp: boolean;
  roundType: string | null;
  expectedKeyPoints: string[];
  status: QuestionStatus;
  askedAt: Date;
  answeredAt: Date | null;
}

const interviewQuestionSchema = new Schema<IInterviewQuestion>(
  {
    interviewId: {
      type: Schema.Types.ObjectId,
      ref: "Interview",
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    questionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    domain: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    concept: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
    },
    questionText: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    isFollowUp: {
      type: Boolean,
      default: false,
    },
    roundType: {
      type: String,
      default: null,
      maxlength: 40,
    },
    expectedKeyPoints: {
      type: [String],
      default: [],
      select: false,
    },
    status: {
      type: String,
      enum: ["pending", "answered", "skipped"],
      default: "pending",
    },
    askedAt: {
      type: Date,
      default: () => new Date(),
    },
    answeredAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "questions",
  }
);

interviewQuestionSchema.index({ interviewId: 1, questionNumber: 1 }, { unique: true });

export const InterviewQuestion =
  (mongoose.models.InterviewQuestion as mongoose.Model<IInterviewQuestion> | undefined) ??
  mongoose.model<IInterviewQuestion>("InterviewQuestion", interviewQuestionSchema);
