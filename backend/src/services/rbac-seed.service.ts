import mongoose from "mongoose";
import { SYSTEM_PERMISSIONS, SYSTEM_ROLES } from "../config/permissions";
import { Permission, Role, RolePermission, User } from "../models";

/**
 * Idempotently seeds system permissions, core roles (student, mentor, administrator),
 * default role-permission relationships, and backfills missing User.roleId references.
 * Never overwrites administrator customizations on already-seeded roles.
 */
export async function seedRbacDefaults(): Promise<void> {
  if (mongoose.connection.readyState !== 1) return;

  // 1. Upsert all system permissions
  const permissionIdByKey = new Map<string, mongoose.Types.ObjectId>();
  for (const def of SYSTEM_PERMISSIONS) {
    const doc = await Permission.findOneAndUpdate(
      { key: def.key },
      {
        $setOnInsert: {
          key: def.key,
          name: def.name,
          category: def.category,
          description: def.description,
          isSystem: true,
        },
      },
      { upsert: true, new: true }
    );
    permissionIdByKey.set(def.key, doc._id as mongoose.Types.ObjectId);
  }

  // 2. Ensure core system roles exist and link default permissions ONLY when the role is newly created
  for (const roleDef of SYSTEM_ROLES) {
    const existingRole = await Role.findOne({ name: roleDef.name });
    let roleDoc = existingRole;
    let created = false;

    if (!roleDoc) {
      roleDoc = await Role.create({
        name: roleDef.name,
        displayName: roleDef.displayName,
        description: roleDef.description,
        hierarchyLevel: roleDef.hierarchyLevel,
        isSystem: true,
        isActive: true,
      });
      created = true;
    }

    if (created) {
      const links = roleDef.permissions
        .map((key) => permissionIdByKey.get(key))
        .filter((id): id is mongoose.Types.ObjectId => Boolean(id))
        .map((permissionId) => ({
          roleId: roleDoc._id,
          permissionId,
          grantedBy: null,
        }));

      if (links.length > 0) {
        await RolePermission.insertMany(links, { ordered: false });
      }
    }

    // Backfill roleId on existing users whose role matches and roleId is missing
    await User.updateMany(
      { role: roleDef.name, roleId: null },
      { $set: { roleId: roleDoc._id } }
    );
  }

  console.info(
    `[RBAC] Verified ${SYSTEM_PERMISSIONS.length} permissions and ${SYSTEM_ROLES.length} system roles`
  );
}
