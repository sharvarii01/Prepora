import mongoose, { type Document, Schema } from "mongoose";

export interface IRoadmapProgress extends Document {
  userId: mongoose.Types.ObjectId;
  roadmapId: mongoose.Types.ObjectId;
  itemId: string;
  completed: boolean;
  notes: string;
  completedAt: Date | null;
  updatedAt: Date;
}

const roadmapProgressSchema = new Schema<IRoadmapProgress>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    roadmapId: { type: Schema.Types.ObjectId, ref: "LearningRoadmap", required: true, index: true },
    itemId: { type: String, required: true },
    completed: { type: Boolean, default: false },
    notes: { type: String, default: "", maxlength: 400 },
    completedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: "roadmap_progress",
  }
);

roadmapProgressSchema.index({ roadmapId: 1, itemId: 1 }, { unique: true });

export const RoadmapProgress =
  (mongoose.models.RoadmapProgress as mongoose.Model<IRoadmapProgress> | undefined) ??
  mongoose.model<IRoadmapProgress>("RoadmapProgress", roadmapProgressSchema);
