import mongoose, { type Document, Schema } from "mongoose";

export interface IRolePermission extends Document {
  roleId: mongoose.Types.ObjectId;
  permissionId: mongoose.Types.ObjectId;
  grantedBy: mongoose.Types.ObjectId | null;
  createdAt: Date;
}

const rolePermissionSchema = new Schema<IRolePermission>(
  {
    roleId: {
      type: Schema.Types.ObjectId,
      ref: "Role",
      required: true,
      index: true,
    },
    permissionId: {
      type: Schema.Types.ObjectId,
      ref: "Permission",
      required: true,
      index: true,
    },
    grantedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "role_permissions",
  }
);

rolePermissionSchema.index({ roleId: 1, permissionId: 1 }, { unique: true });

export const RolePermission =
  (mongoose.models.RolePermission as mongoose.Model<IRolePermission> | undefined) ??
  mongoose.model<IRolePermission>("RolePermission", rolePermissionSchema);
