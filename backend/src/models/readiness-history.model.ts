import mongoose, { type Document, Schema } from "mongoose";
import type { IReadinessCriteriaScores, ReadinessClassification } from "./placement-readiness.model";

export interface IReadinessHistory extends Document {
  userId: mongoose.Types.ObjectId;
  overallScore: number;
  classification: ReadinessClassification;
  isHighPotential: boolean;
  criteriaScores: IReadinessCriteriaScores;
  interviewAverageScore: number;
  completedRoadmapItems: number;
  trigger:
    | "resume_uploaded"
    | "skill_assessment"
    | "manual_recalculate"
    | "roadmap_progress"
    | "weights_updated"
    | "interview_completed"
    | "simulation_completed";
  recordedAt: Date;
}

const readinessHistorySchema = new Schema<IReadinessHistory>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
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
    criteriaScores: {
      resumeQuality: { type: Number, required: true },
      technicalKnowledge: { type: Number, required: true },
      interviewPerformance: { type: Number, required: true },
      problemSolving: { type: Number, required: true },
      communication: { type: Number, required: true },
      industryRelevance: { type: Number, required: true },
    },
    interviewAverageScore: { type: Number, default: 0 },
    completedRoadmapItems: { type: Number, default: 0 },
    trigger: {
      type: String,
      enum: [
        "resume_uploaded",
        "skill_assessment",
        "manual_recalculate",
        "roadmap_progress",
        "weights_updated",
        "interview_completed",
        "simulation_completed",
      ],
      required: true,
    },
    recordedAt: { type: Date, default: () => new Date() },
  },
  {
    timestamps: false,
    collection: "readiness_history",
  }
);

readinessHistorySchema.index({ userId: 1, recordedAt: -1 });

export const ReadinessHistory =
  (mongoose.models.ReadinessHistory as mongoose.Model<IReadinessHistory> | undefined) ??
  mongoose.model<IReadinessHistory>("ReadinessHistory", readinessHistorySchema);
