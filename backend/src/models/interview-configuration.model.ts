import mongoose, { type Document, Schema } from "mongoose";
import {
  EXPERIENCE_LEVELS,
  INTERVIEW_ROUND_TYPES,
  type ExperienceLevel,
  type InterviewRoundType,
} from "./company-profile.model";
import type { InterviewDifficulty } from "./interview.model";

export interface IInterviewConfiguration extends Document {
  userId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  companySlug: string;
  companyName: string;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  difficulty: InterviewDifficulty;
  durationMinutes: number;
  selectedRounds: InterviewRoundType[];
  questionsPerRound: number;
  createdAt: Date;
  updatedAt: Date;
}

const interviewConfigurationSchema = new Schema<IInterviewConfiguration>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: "CompanyProfile", required: true },
    companySlug: { type: String, required: true, lowercase: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    targetRole: { type: String, required: true, trim: true, maxlength: 80 },
    experienceLevel: { type: String, enum: EXPERIENCE_LEVELS, required: true },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
    },
    durationMinutes: { type: Number, required: true, min: 10, max: 120 },
    selectedRounds: {
      type: [String],
      enum: INTERVIEW_ROUND_TYPES,
      required: true,
    },
    questionsPerRound: { type: Number, required: true, min: 1, max: 4, default: 2 },
  },
  {
    timestamps: true,
    collection: "interview_configurations",
  }
);

interviewConfigurationSchema.index({ userId: 1, createdAt: -1 });

export const InterviewConfiguration =
  (mongoose.models.InterviewConfiguration as mongoose.Model<IInterviewConfiguration> | undefined) ??
  mongoose.model<IInterviewConfiguration>("InterviewConfiguration", interviewConfigurationSchema);
