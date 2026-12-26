import mongoose, { type Document, Schema } from "mongoose";

export const SKILL_CATEGORIES = [
  "programming_languages",
  "dsa",
  "dbms",
  "web_development",
  "core_cs",
  "problem_solving",
  "communication",
  "domain_specific",
] as const;

export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export const SKILL_CATEGORY_LABELS: Record<SkillCategory, string> = {
  programming_languages: "Programming Languages",
  dsa: "DSA",
  dbms: "DBMS & SQL",
  web_development: "Web Development",
  core_cs: "Core CS (OS / CN)",
  problem_solving: "Problem Solving",
  communication: "Communication",
  domain_specific: "Domain Skills",
};

export interface ISkillScoreEntry {
  category: SkillCategory;
  label: string;
  score: number;
  evidenceCount: number;
  source: "interview" | "simulation" | "resume" | "self_check" | "combined";
}

export interface IUserSelfRating {
  category: SkillCategory;
  score: number;
}

export interface ISkillAssessment extends Document {
  userId: mongoose.Types.ObjectId;
  skills: ISkillScoreEntry[];
  selfRatings: IUserSelfRating[];
  overallTechnicalScore: number;
  evidenceSummary: {
    interviewReportsUsed: number;
    companyReportsUsed: number;
    hasResumeData: boolean;
    hasSelfRatings: boolean;
  };
  assessedAt: Date;
}

const userSelfRatingSchema = new Schema<IUserSelfRating>(
  {
    category: { type: String, enum: SKILL_CATEGORIES, required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
  },
  { _id: false }
);

const skillEntrySchema = new Schema<ISkillScoreEntry>(
  {
    category: { type: String, enum: SKILL_CATEGORIES, required: true },
    label: { type: String, required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    evidenceCount: { type: Number, required: true, default: 0, min: 0 },
    source: {
      type: String,
      enum: ["interview", "simulation", "resume", "self_check", "combined"],
      required: true,
    },
  },
  { _id: false }
);

const skillAssessmentSchema = new Schema<ISkillAssessment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    skills: { type: [skillEntrySchema], default: [] },
    selfRatings: { type: [userSelfRatingSchema], default: [] },
    overallTechnicalScore: { type: Number, required: true, min: 0, max: 100 },
    evidenceSummary: {
      interviewReportsUsed: { type: Number, default: 0 },
      companyReportsUsed: { type: Number, default: 0 },
      hasResumeData: { type: Boolean, default: false },
      hasSelfRatings: { type: Boolean, default: false },
    },
    assessedAt: { type: Date, default: () => new Date() },
  },
  {
    timestamps: false,
    collection: "skill_assessments",
  }
);

skillAssessmentSchema.index({ userId: 1, assessedAt: -1 });

export const SkillAssessment =
  (mongoose.models.SkillAssessment as mongoose.Model<ISkillAssessment> | undefined) ??
  mongoose.model<ISkillAssessment>("SkillAssessment", skillAssessmentSchema);
