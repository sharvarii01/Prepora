import mongoose, { type Document, Schema } from "mongoose";
import {
  EXPERIENCE_LEVELS,
  INTERVIEW_ROUND_TYPES,
  type CompanyCategory,
  type ExperienceLevel,
  type InterviewRoundType,
} from "./company-profile.model";
import type { InterviewDifficulty, InterviewStatus } from "./interview.model";

export interface ISessionRoundProgress {
  roundType: InterviewRoundType;
  label: string;
  questionCount: number;
  attemptedCount: number;
  skippedCount: number;
  status: "pending" | "in_progress" | "completed";
}

export interface ICompanyInterviewSession extends Document {
  userId: mongoose.Types.ObjectId;
  interviewId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  configurationId: mongoose.Types.ObjectId;
  companySlug: string;
  companyName: string;
  companyCategory: CompanyCategory;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  initialDifficulty: InterviewDifficulty;
  currentDifficulty: InterviewDifficulty;
  durationMinutes: number;
  totalQuestions: number;
  questionsPerRound: number;
  rounds: ISessionRoundProgress[];
  currentRoundIndex: number;
  attemptNumber: number;
  status: InterviewStatus;
  overallScore: number | null;
  startedAt: Date;
  endsAt: Date;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const roundProgressSchema = new Schema<ISessionRoundProgress>(
  {
    roundType: { type: String, enum: INTERVIEW_ROUND_TYPES, required: true },
    label: { type: String, required: true },
    questionCount: { type: Number, required: true, min: 1 },
    attemptedCount: { type: Number, default: 0, min: 0 },
    skippedCount: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ["pending", "in_progress", "completed"],
      default: "pending",
    },
  },
  { _id: false }
);

const companyInterviewSessionSchema = new Schema<ICompanyInterviewSession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    interviewId: { type: Schema.Types.ObjectId, ref: "Interview", required: true, unique: true },
    companyId: { type: Schema.Types.ObjectId, ref: "CompanyProfile", required: true },
    configurationId: {
      type: Schema.Types.ObjectId,
      ref: "InterviewConfiguration",
      required: true,
    },
    companySlug: { type: String, required: true, lowercase: true, index: true },
    companyName: { type: String, required: true },
    companyCategory: { type: String, enum: ["product", "service", "startup"], required: true },
    targetRole: { type: String, required: true },
    experienceLevel: { type: String, enum: EXPERIENCE_LEVELS, required: true },
    initialDifficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
    },
    currentDifficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
    },
    durationMinutes: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    questionsPerRound: { type: Number, required: true, default: 2 },
    rounds: { type: [roundProgressSchema], default: [] },
    currentRoundIndex: { type: Number, default: 0, min: 0 },
    attemptNumber: { type: Number, default: 1, min: 1 },
    status: {
      type: String,
      enum: ["in_progress", "completed", "abandoned"],
      default: "in_progress",
      index: true,
    },
    overallScore: { type: Number, default: null },
    startedAt: { type: Date, default: () => new Date() },
    endsAt: { type: Date, required: true },
    completedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: "company_interview_sessions",
  }
);

companyInterviewSessionSchema.index({ userId: 1, createdAt: -1 });
companyInterviewSessionSchema.index({ userId: 1, companySlug: 1, targetRole: 1 });

export const CompanyInterviewSession =
  (mongoose.models.CompanyInterviewSession as mongoose.Model<ICompanyInterviewSession> | undefined) ??
  mongoose.model<ICompanyInterviewSession>("CompanyInterviewSession", companyInterviewSessionSchema);
