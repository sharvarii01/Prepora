import mongoose, { type Document, Schema } from "mongoose";

export type MentorAssignmentStatus = "active" | "inactive";

export interface IMentorAssignment extends Document {
  mentorId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  assignedBy: mongoose.Types.ObjectId;
  status: MentorAssignmentStatus;
  notes: string;
  assignedAt: Date;
  endedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const mentorAssignmentSchema = new Schema<IMentorAssignment>(
  {
    mentorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    assignedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
    },
    assignedAt: {
      type: Date,
      default: () => new Date(),
    },
    endedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "mentor_assignments",
  }
);

mentorAssignmentSchema.index({ mentorId: 1, studentId: 1 }, { unique: true });

export const MentorAssignment =
  (mongoose.models.MentorAssignment as mongoose.Model<IMentorAssignment> | undefined) ??
  mongoose.model<IMentorAssignment>("MentorAssignment", mentorAssignmentSchema);
