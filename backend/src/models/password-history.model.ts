import mongoose, { type Document, Schema } from "mongoose";

export interface IPasswordHistory extends Document {
  userId: mongoose.Types.ObjectId;
  passwordHash: string;
  createdAt: Date;
}

const passwordHistorySchema = new Schema<IPasswordHistory>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "password_histories",
  }
);

passwordHistorySchema.index({ userId: 1, createdAt: -1 });

export const PasswordHistory =
  (mongoose.models.PasswordHistory as mongoose.Model<IPasswordHistory> | undefined) ??
  mongoose.model<IPasswordHistory>("PasswordHistory", passwordHistorySchema);
