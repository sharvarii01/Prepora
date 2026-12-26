import mongoose, { type Document, Schema } from "mongoose";
import type { IDifficultyStep } from "./interview.model";

export interface ITopicPerformance {
  domain: string;
  averageScore: number;
  questionsCount: number;
  attemptedCount: number;
  skippedCount: number;
}

export interface IDimensionAverages {
  technicalAccuracy: number;
  conceptualUnderstanding: number;
  completeness: number;
  problemSolving: number;
  communicationClarity: number;
}

export interface IInterviewReport extends Document {
  interviewId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  overallScore: number;
  totalQuestions: number;
  attemptedCount: number;
  skippedCount: number;
  repeatedAnswerCount: number;
  durationUsedSeconds: number;
  dimensionAverages: IDimensionAverages;
  topicPerformance: ITopicPerformance[];
  difficultyProgression: IDifficultyStep[];
  strongAreas: string[];
  weakAreas: string[];
  communicationEvaluation: string;
  executiveSummary: string;
  recommendations: string[];
  generatedAt: Date;
}

const topicPerformanceSchema = new Schema<ITopicPerformance>(
  {
    domain: { type: String, required: true },
    averageScore: { type: Number, required: true, min: 0, max: 100 },
    questionsCount: { type: Number, required: true },
    attemptedCount: { type: Number, required: true },
    skippedCount: { type: Number, required: true },
  },
  { _id: false }
);

const dimensionAveragesSchema = new Schema<IDimensionAverages>(
  {
    technicalAccuracy: { type: Number, required: true, min: 0, max: 100 },
    conceptualUnderstanding: { type: Number, required: true, min: 0, max: 100 },
    completeness: { type: Number, required: true, min: 0, max: 100 },
    problemSolving: { type: Number, required: true, min: 0, max: 100 },
    communicationClarity: { type: Number, required: true, min: 0, max: 100 },
  },
  { _id: false }
);

const difficultyProgressionSchema = new Schema<IDifficultyStep>(
  {
    questionNumber: { type: Number, required: true },
    difficulty: { type: String, enum: ["beginner", "intermediate", "advanced"], required: true },
    score: { type: Number, default: null },
    reason: { type: String, required: true },
  },
  { _id: false }
);

const interviewReportSchema = new Schema<IInterviewReport>(
  {
    interviewId: {
      type: Schema.Types.ObjectId,
      ref: "Interview",
      required: true,
      unique: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    overallScore: { type: Number, required: true, min: 0, max: 100 },
    totalQuestions: { type: Number, required: true },
    attemptedCount: { type: Number, required: true },
    skippedCount: { type: Number, required: true },
    repeatedAnswerCount: { type: Number, default: 0, min: 0 },
    durationUsedSeconds: { type: Number, required: true, min: 0 },
    dimensionAverages: { type: dimensionAveragesSchema, required: true },
    topicPerformance: { type: [topicPerformanceSchema], default: [] },
    difficultyProgression: { type: [difficultyProgressionSchema], default: [] },
    strongAreas: { type: [String], default: [] },
    weakAreas: { type: [String], default: [] },
    communicationEvaluation: { type: String, required: true, maxlength: 1500 },
    executiveSummary: { type: String, required: true, maxlength: 2000 },
    recommendations: { type: [String], default: [] },
    generatedAt: { type: Date, default: () => new Date() },
  },
  {
    timestamps: false,
    collection: "interview_reports",
  }
);

export const InterviewReport =
  (mongoose.models.InterviewReport as mongoose.Model<IInterviewReport> | undefined) ??
  mongoose.model<IInterviewReport>("InterviewReport", interviewReportSchema);
