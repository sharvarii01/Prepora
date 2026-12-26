import mongoose, { type Document, Schema } from "mongoose";

export type InterviewDifficulty = "beginner" | "intermediate" | "advanced";
export type InterviewStatus = "in_progress" | "completed" | "abandoned";

export const SUPPORTED_INTERVIEW_DOMAINS = [
  "Java",
  "Python",
  "JavaScript",
  "React",
  "SQL",
  "DSA",
  "DBMS",
  "Operating Systems",
  "Computer Networks",
] as const;

export type InterviewDomain = (typeof SUPPORTED_INTERVIEW_DOMAINS)[number];

export interface IDifficultyStep {
  questionNumber: number;
  difficulty: InterviewDifficulty;
  score: number | null;
  reason: string;
}

export interface IInterview extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  domains: string[];
  initialDifficulty: InterviewDifficulty;
  currentDifficulty: InterviewDifficulty;
  durationMinutes: number;
  totalQuestions: number;
  status: InterviewStatus;
  currentQuestionNumber: number;
  attemptedCount: number;
  skippedCount: number;
  repeatedAnswerAttempts: Array<{ questionNumber: number; attemptedAt: Date }>;
  coveredConcepts: string[];
  difficultyProgression: IDifficultyStep[];
  startedAt: Date;
  endsAt: Date;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const difficultyStepSchema = new Schema<IDifficultyStep>(
  {
    questionNumber: { type: Number, required: true },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
    },
    score: { type: Number, default: null },
    reason: { type: String, required: true, maxlength: 240 },
  },
  { _id: false }
);

const interviewSchema = new Schema<IInterview>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    domains: {
      type: [String],
      required: true,
    },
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
    durationMinutes: {
      type: Number,
      required: true,
      min: 5,
      max: 120,
    },
    totalQuestions: {
      type: Number,
      required: true,
      min: 1,
      max: 24,
    },
    status: {
      type: String,
      enum: ["in_progress", "completed", "abandoned"],
      default: "in_progress",
      index: true,
    },
    currentQuestionNumber: {
      type: Number,
      default: 1,
      min: 1,
    },
    attemptedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    skippedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    repeatedAnswerAttempts: {
      type: [
        {
          questionNumber: { type: Number, required: true },
          attemptedAt: { type: Date, default: () => new Date() },
        },
      ],
      default: [],
    },
    coveredConcepts: {
      type: [String],
      default: [],
    },
    difficultyProgression: {
      type: [difficultyStepSchema],
      default: [],
    },
    startedAt: {
      type: Date,
      default: () => new Date(),
    },
    endsAt: {
      type: Date,
      required: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "interviews",
  }
);

interviewSchema.index({ userId: 1, createdAt: -1 });
interviewSchema.index({ userId: 1, status: 1 });

export const Interview =
  (mongoose.models.Interview as mongoose.Model<IInterview> | undefined) ??
  mongoose.model<IInterview>("Interview", interviewSchema);
