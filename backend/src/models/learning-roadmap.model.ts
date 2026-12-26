import mongoose, { type Document, Schema } from "mongoose";
import { CANDIDATE_TRACKS, type CandidateTrack } from "./resume-analysis.model";

export const ROADMAP_CATEGORIES = [
  "technologies",
  "projects",
  "certifications",
  "interview_topics",
  "dsa_practice",
  "communication",
] as const;

export type RoadmapCategory = (typeof ROADMAP_CATEGORIES)[number];

export interface IRoadmapItem {
  itemId: string;
  category: RoadmapCategory;
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  estimatedHours: number;
  targetSkill: string;
}

export interface ILearningRoadmap extends Document {
  userId: mongoose.Types.ObjectId;
  readinessId: mongoose.Types.ObjectId | null;
  candidateTrack: CandidateTrack;
  targetRole: string;
  summary: string;
  items: IRoadmapItem[];
  weakAreasSnapshot: string[];
  isOutdated: boolean;
  outdatedReason: string | null;
  isActive: boolean;
  generatedAt: Date;
}

const roadmapItemSchema = new Schema<IRoadmapItem>(
  {
    itemId: { type: String, required: true },
    category: { type: String, enum: ROADMAP_CATEGORIES, required: true },
    title: { type: String, required: true, maxlength: 140 },
    description: { type: String, required: true, maxlength: 600 },
    priority: { type: String, enum: ["high", "medium", "low"], required: true },
    estimatedHours: { type: Number, required: true, min: 1, max: 200 },
    targetSkill: { type: String, required: true, maxlength: 80 },
  },
  { _id: false }
);

const learningRoadmapSchema = new Schema<ILearningRoadmap>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    readinessId: { type: Schema.Types.ObjectId, ref: "PlacementReadiness", default: null },
    candidateTrack: { type: String, enum: CANDIDATE_TRACKS, required: true },
    targetRole: { type: String, required: true, maxlength: 80 },
    summary: { type: String, required: true, maxlength: 1200 },
    items: { type: [roadmapItemSchema], default: [] },
    weakAreasSnapshot: { type: [String], default: [] },
    isOutdated: { type: Boolean, default: false },
    outdatedReason: { type: String, default: null },
    isActive: { type: Boolean, default: true, index: true },
    generatedAt: { type: Date, default: () => new Date() },
  },
  {
    timestamps: false,
    collection: "roadmaps",
  }
);

learningRoadmapSchema.index({ userId: 1, generatedAt: -1 });

export const LearningRoadmap =
  (mongoose.models.LearningRoadmap as mongoose.Model<ILearningRoadmap> | undefined) ??
  mongoose.model<ILearningRoadmap>("LearningRoadmap", learningRoadmapSchema);
