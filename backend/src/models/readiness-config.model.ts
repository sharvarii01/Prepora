import mongoose, { type Document, Schema } from "mongoose";

export interface IReadinessWeights {
  resumeQuality: number;
  technicalKnowledge: number;
  interviewPerformance: number;
  problemSolving: number;
  communication: number;
  industryRelevance: number;
}

export interface IClassificationThresholds {
  placementReadyMin: number;
  needsImprovementMin: number;
  highPotentialMinScore: number;
  highPotentialMinGrowth: number;
}

export interface IReadinessConfig extends Document {
  key: string;
  weights: IReadinessWeights;
  thresholds: IClassificationThresholds;
  updatedBy: mongoose.Types.ObjectId | null;
  updatedAt: Date;
}

export const DEFAULT_READINESS_WEIGHTS: IReadinessWeights = {
  resumeQuality: 20,
  technicalKnowledge: 20,
  interviewPerformance: 20,
  problemSolving: 15,
  communication: 10,
  industryRelevance: 15,
};

export const DEFAULT_CLASSIFICATION_THRESHOLDS: IClassificationThresholds = {
  placementReadyMin: 80,
  needsImprovementMin: 50,
  highPotentialMinScore: 65,
  highPotentialMinGrowth: 5,
};

const readinessConfigSchema = new Schema<IReadinessConfig>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    weights: {
      resumeQuality: { type: Number, required: true, min: 0, max: 100 },
      technicalKnowledge: { type: Number, required: true, min: 0, max: 100 },
      interviewPerformance: { type: Number, required: true, min: 0, max: 100 },
      problemSolving: { type: Number, required: true, min: 0, max: 100 },
      communication: { type: Number, required: true, min: 0, max: 100 },
      industryRelevance: { type: Number, required: true, min: 0, max: 100 },
    },
    thresholds: {
      placementReadyMin: { type: Number, required: true, min: 60, max: 98 },
      needsImprovementMin: { type: Number, required: true, min: 20, max: 79 },
      highPotentialMinScore: { type: Number, required: true, min: 40, max: 90 },
      highPotentialMinGrowth: { type: Number, required: true, min: 1, max: 30 },
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  {
    timestamps: true,
    collection: "readiness_configs",
  }
);

export const ReadinessConfig =
  (mongoose.models.ReadinessConfig as mongoose.Model<IReadinessConfig> | undefined) ??
  mongoose.model<IReadinessConfig>("ReadinessConfig", readinessConfigSchema);
