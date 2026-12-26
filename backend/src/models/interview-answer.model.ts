import mongoose, { type Document, Schema } from "mongoose";
import type { InterviewDifficulty } from "./interview.model";

export interface IAnswerEvaluation {
  overallScore: number;
  technicalAccuracy: number;
  conceptualUnderstanding: number;
  completeness: number;
  problemSolving: number;
  communicationClarity: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  recommendedNextDifficulty: InterviewDifficulty;
  difficultyReason: string;
  keyConceptsDetected: string[];
}

export interface IInterviewAnswer extends Document {
  interviewId: mongoose.Types.ObjectId;
  questionId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  answerText: string;
  isSkipped: boolean;
  timeTakenSeconds: number;
  evaluation: IAnswerEvaluation | null;
  createdAt: Date;
}

const evaluationSchema = new Schema<IAnswerEvaluation>(
  {
    overallScore: { type: Number, required: true, min: 0, max: 100 },
    technicalAccuracy: { type: Number, required: true, min: 0, max: 100 },
    conceptualUnderstanding: { type: Number, required: true, min: 0, max: 100 },
    completeness: { type: Number, required: true, min: 0, max: 100 },
    problemSolving: { type: Number, required: true, min: 0, max: 100 },
    communicationClarity: { type: Number, required: true, min: 0, max: 100 },
    feedback: { type: String, required: true, maxlength: 1500 },
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },
    recommendedNextDifficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
    },
    difficultyReason: { type: String, required: true, maxlength: 240 },
    keyConceptsDetected: { type: [String], default: [] },
  },
  { _id: false }
);

const interviewAnswerSchema = new Schema<IInterviewAnswer>(
  {
    interviewId: {
      type: Schema.Types.ObjectId,
      ref: "Interview",
      required: true,
      index: true,
    },
    questionId: {
      type: Schema.Types.ObjectId,
      ref: "InterviewQuestion",
      required: true,
      unique: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    answerText: {
      type: String,
      default: "",
      maxlength: 8000,
    },
    isSkipped: {
      type: Boolean,
      default: false,
    },
    timeTakenSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    evaluation: {
      type: evaluationSchema,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "answers",
  }
);

interviewAnswerSchema.index({ interviewId: 1, createdAt: 1 });

export const InterviewAnswer =
  (mongoose.models.InterviewAnswer as mongoose.Model<IInterviewAnswer> | undefined) ??
  mongoose.model<IInterviewAnswer>("InterviewAnswer", interviewAnswerSchema);
