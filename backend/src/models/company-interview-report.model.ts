import mongoose, { type Document, Schema } from "mongoose";
import { INTERVIEW_ROUND_TYPES, type InterviewRoundType } from "./company-profile.model";
import type { IDifficultyStep } from "./interview.model";
import type { IDimensionAverages } from "./interview-report.model";

export interface IRoundPerformance {
  roundType: InterviewRoundType;
  label: string;
  averageScore: number;
  questionsCount: number;
  attemptedCount: number;
  skippedCount: number;
}

export interface ICompanyInterviewReport extends Document {
  sessionId: mongoose.Types.ObjectId;
  interviewId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  companySlug: string;
  companyName: string;
  targetRole: string;
  experienceLevel: string;
  overallScore: number;
  passingThreshold: number;
  strongThreshold: number;
  totalQuestions: number;
  attemptedCount: number;
  skippedCount: number;
  repeatedAnswerCount: number;
  durationUsedSeconds: number;
  roundPerformance: IRoundPerformance[];
  dimensionAverages: IDimensionAverages;
  difficultyProgression: IDifficultyStep[];
  technicalStrengths: string[];
  weaknesses: string[];
  expectedPerformanceStandards: string;
  recommendations: string[];
  suggestedTopics: string[];
  executiveSummary: string;
  communicationEvaluation: string;
  simulationDisclaimer: string;
  generatedAt: Date;
}

const roundPerformanceSchema = new Schema<IRoundPerformance>(
  {
    roundType: { type: String, enum: INTERVIEW_ROUND_TYPES, required: true },
    label: { type: String, required: true },
    averageScore: { type: Number, required: true, min: 0, max: 100 },
    questionsCount: { type: Number, required: true },
    attemptedCount: { type: Number, required: true },
    skippedCount: { type: Number, required: true },
  },
  { _id: false }
);

const companyInterviewReportSchema = new Schema<ICompanyInterviewReport>(
  {
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: "CompanyInterviewSession",
      required: true,
      unique: true,
    },
    interviewId: { type: Schema.Types.ObjectId, ref: "Interview", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    companySlug: { type: String, required: true },
    companyName: { type: String, required: true },
    targetRole: { type: String, required: true },
    experienceLevel: { type: String, required: true },
    overallScore: { type: Number, required: true, min: 0, max: 100 },
    passingThreshold: { type: Number, required: true },
    strongThreshold: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    attemptedCount: { type: Number, required: true },
    skippedCount: { type: Number, required: true },
    repeatedAnswerCount: { type: Number, default: 0, min: 0 },
    durationUsedSeconds: { type: Number, required: true },
    roundPerformance: { type: [roundPerformanceSchema], default: [] },
    dimensionAverages: {
      technicalAccuracy: { type: Number, required: true },
      conceptualUnderstanding: { type: Number, required: true },
      completeness: { type: Number, required: true },
      problemSolving: { type: Number, required: true },
      communicationClarity: { type: Number, required: true },
    },
    difficultyProgression: {
      type: [
        {
          questionNumber: { type: Number, required: true },
          difficulty: { type: String, enum: ["beginner", "intermediate", "advanced"], required: true },
          score: { type: Number, default: null },
          reason: { type: String, required: true },
        },
      ],
      default: [],
    },
    technicalStrengths: { type: [String], default: [] },
    weaknesses: { type: [String], default: [] },
    expectedPerformanceStandards: { type: String, required: true, maxlength: 1500 },
    recommendations: { type: [String], default: [] },
    suggestedTopics: { type: [String], default: [] },
    executiveSummary: { type: String, required: true, maxlength: 2000 },
    communicationEvaluation: { type: String, required: true, maxlength: 1500 },
    simulationDisclaimer: {
      type: String,
      required: true,
      default:
        "This report is AI-generated simulation feedback based on a configurable interview profile. It does not represent an official hiring standard or decision from any company.",
    },
    generatedAt: { type: Date, default: () => new Date() },
  },
  {
    timestamps: false,
    collection: "company_interview_reports",
  }
);

export const CompanyInterviewReport =
  (mongoose.models.CompanyInterviewReport as mongoose.Model<ICompanyInterviewReport> | undefined) ??
  mongoose.model<ICompanyInterviewReport>("CompanyInterviewReport", companyInterviewReportSchema);
