import mongoose, { type Document, Schema } from "mongoose";
import type { IReadinessWeights } from "./readiness-config.model";

export type ReadinessClassification =
  | "Placement Ready"
  | "High Potential Candidate"
  | "Needs Improvement"
  | "Requires Strong Preparation";

export interface IReadinessCriteriaScores {
  resumeQuality: number;
  technicalKnowledge: number;
  interviewPerformance: number;
  problemSolving: number;
  communication: number;
  industryRelevance: number;
}

export interface IPlacementReadiness extends Document {
  userId: mongoose.Types.ObjectId;
  overallScore: number;
  classification: ReadinessClassification;
  isHighPotential: boolean;
  classificationReason: string;
  criteriaScores: IReadinessCriteriaScores;
  weightsSnapshot: IReadinessWeights;
  methodologySummary: string;
  dataSources: {
    resumeId: string | null;
    interviewReportsCount: number;
    companyReportsCount: number;
    hasSkillAssessment: boolean;
  };
  strengths: string[];
  weaknesses: string[];
  recommendedNextSteps: string[];
  calculatedAt: Date;
}

const criteriaScoresSchema = new Schema<IReadinessCriteriaScores>(
  {
    resumeQuality: { type: Number, required: true, min: 0, max: 100 },
    technicalKnowledge: { type: Number, required: true, min: 0, max: 100 },
    interviewPerformance: { type: Number, required: true, min: 0, max: 100 },
    problemSolving: { type: Number, required: true, min: 0, max: 100 },
    communication: { type: Number, required: true, min: 0, max: 100 },
    industryRelevance: { type: Number, required: true, min: 0, max: 100 },
  },
  { _id: false }
);

const placementReadinessSchema = new Schema<IPlacementReadiness>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    overallScore: { type: Number, required: true, min: 0, max: 100 },
    classification: {
      type: String,
      enum: [
        "Placement Ready",
        "High Potential Candidate",
        "Needs Improvement",
        "Requires Strong Preparation",
      ],
      required: true,
    },
    isHighPotential: { type: Boolean, default: false },
    classificationReason: { type: String, required: true, maxlength: 500 },
    criteriaScores: { type: criteriaScoresSchema, required: true },
    weightsSnapshot: {
      resumeQuality: { type: Number, required: true },
      technicalKnowledge: { type: Number, required: true },
      interviewPerformance: { type: Number, required: true },
      problemSolving: { type: Number, required: true },
      communication: { type: Number, required: true },
      industryRelevance: { type: Number, required: true },
    },
    methodologySummary: { type: String, required: true, maxlength: 800 },
    dataSources: {
      resumeId: { type: String, default: null },
      interviewReportsCount: { type: Number, default: 0 },
      companyReportsCount: { type: Number, default: 0 },
      hasSkillAssessment: { type: Boolean, default: false },
    },
    strengths: { type: [String], default: [] },
    weaknesses: { type: [String], default: [] },
    recommendedNextSteps: { type: [String], default: [] },
    calculatedAt: { type: Date, default: () => new Date() },
  },
  {
    timestamps: false,
    collection: "placement_assessments",
  }
);

export const PlacementReadiness =
  (mongoose.models.PlacementReadiness as mongoose.Model<IPlacementReadiness> | undefined) ??
  mongoose.model<IPlacementReadiness>("PlacementReadiness", placementReadinessSchema);
