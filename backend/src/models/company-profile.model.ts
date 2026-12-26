import mongoose, { type Document, Schema } from "mongoose";
import type { InterviewDifficulty } from "./interview.model";

export type CompanyCategory = "product" | "service" | "startup";

export const SUPPORTED_RECRUITER_ROLES = [
  "Software Engineer",
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "Data Analyst",
  "Data Scientist",
  "Java Developer",
  "Python Developer",
] as const;

export type RecruiterTargetRole = (typeof SUPPORTED_RECRUITER_ROLES)[number];

export const INTERVIEW_ROUND_TYPES = [
  "technical",
  "dsa_coding",
  "system_design",
  "project_discussion",
  "hr",
  "managerial",
] as const;

export type InterviewRoundType = (typeof INTERVIEW_ROUND_TYPES)[number];

export const ROUND_LABELS: Record<InterviewRoundType, string> = {
  technical: "Technical Round",
  dsa_coding: "DSA & Coding Round",
  system_design: "System Design Round",
  project_discussion: "Project Discussion",
  hr: "HR Round",
  managerial: "Managerial Round",
};

export const EXPERIENCE_LEVELS = ["fresher", "junior", "mid", "senior"] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export interface ICompanyStyleGuide {
  interviewerTone: string;
  emphasisAreas: string[];
  evaluationFocus: string[];
  typicalPatterns: string[];
  difficultyBias: InterviewDifficulty;
}

export interface ICompanyProfile extends Document {
  slug: string;
  name: string;
  shortCode: string;
  brandAccent: string;
  category: CompanyCategory;
  tagline: string;
  description: string;
  styleGuide: ICompanyStyleGuide;
  defaultRounds: InterviewRoundType[];
  supportedRoles: string[];
  performanceStandards: {
    strongThreshold: number;
    passingThreshold: number;
    rubricNote: string;
  };
  isConfigurable: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const companyProfileSchema = new Schema<ICompanyProfile>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    shortCode: { type: String, required: true, trim: true, maxlength: 6 },
    brandAccent: { type: String, required: true, trim: true, maxlength: 32 },
    category: {
      type: String,
      enum: ["product", "service", "startup"],
      required: true,
      index: true,
    },
    tagline: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    styleGuide: {
      interviewerTone: { type: String, required: true, maxlength: 200 },
      emphasisAreas: { type: [String], default: [] },
      evaluationFocus: { type: [String], default: [] },
      typicalPatterns: { type: [String], default: [] },
      difficultyBias: {
        type: String,
        enum: ["beginner", "intermediate", "advanced"],
        default: "intermediate",
      },
    },
    defaultRounds: {
      type: [String],
      enum: INTERVIEW_ROUND_TYPES,
      default: ["technical", "dsa_coding", "hr"],
    },
    supportedRoles: {
      type: [String],
      default: [...SUPPORTED_RECRUITER_ROLES],
    },
    performanceStandards: {
      strongThreshold: { type: Number, default: 80, min: 50, max: 100 },
      passingThreshold: { type: Number, default: 65, min: 40, max: 95 },
      rubricNote: { type: String, required: true, maxlength: 400 },
    },
    isConfigurable: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    collection: "company_profiles",
  }
);

export const CompanyProfile =
  (mongoose.models.CompanyProfile as mongoose.Model<ICompanyProfile> | undefined) ??
  mongoose.model<ICompanyProfile>("CompanyProfile", companyProfileSchema);
