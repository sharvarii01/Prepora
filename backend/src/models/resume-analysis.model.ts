import mongoose, { type Document, Schema } from "mongoose";

export const CANDIDATE_TRACKS = ["fresher", "internship", "experienced"] as const;
export type CandidateTrack = (typeof CANDIDATE_TRACKS)[number];

export interface IResumeAnalysis extends Document {
  userId: mongoose.Types.ObjectId;
  originalFileName: string;
  fileSizeBytes: number;
  pageCount: number;
  extractedTextHash: string;
  textExcerpt: string;
  targetTrack: CandidateTrack;
  targetRole: string;
  extracted: {
    education: string[];
    technicalSkills: string[];
    projects: string[];
    internships: string[];
    workExperience: string[];
    certifications: string[];
    achievements: string[];
  };
  insights: {
    missingSkills: string[];
    weaknesses: string[];
    skillGaps: string[];
    industryRelevanceSummary: string;
    improvementOpportunities: string[];
  };
  scores: {
    resumeQuality: number;
    industryRelevance: number;
    atsClarity: number;
  };
  isLatest: boolean;
  createdAt: Date;
}

const resumeAnalysisSchema = new Schema<IResumeAnalysis>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    originalFileName: { type: String, required: true, maxlength: 200 },
    fileSizeBytes: { type: Number, required: true, min: 1 },
    pageCount: { type: Number, default: 1, min: 1 },
    extractedTextHash: { type: String, required: true },
    textExcerpt: { type: String, default: "", maxlength: 1500 },
    targetTrack: { type: String, enum: CANDIDATE_TRACKS, default: "fresher" },
    targetRole: { type: String, default: "Software Engineer", maxlength: 80 },
    extracted: {
      education: { type: [String], default: [] },
      technicalSkills: { type: [String], default: [] },
      projects: { type: [String], default: [] },
      internships: { type: [String], default: [] },
      workExperience: { type: [String], default: [] },
      certifications: { type: [String], default: [] },
      achievements: { type: [String], default: [] },
    },
    insights: {
      missingSkills: { type: [String], default: [] },
      weaknesses: { type: [String], default: [] },
      skillGaps: { type: [String], default: [] },
      industryRelevanceSummary: { type: String, default: "", maxlength: 1200 },
      improvementOpportunities: { type: [String], default: [] },
    },
    scores: {
      resumeQuality: { type: Number, required: true, min: 0, max: 100 },
      industryRelevance: { type: Number, required: true, min: 0, max: 100 },
      atsClarity: { type: Number, required: true, min: 0, max: 100 },
    },
    isLatest: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "resumes",
  }
);

resumeAnalysisSchema.index({ userId: 1, createdAt: -1 });

export const ResumeAnalysis =
  (mongoose.models.ResumeAnalysis as mongoose.Model<IResumeAnalysis> | undefined) ??
  mongoose.model<IResumeAnalysis>("ResumeAnalysis", resumeAnalysisSchema);
