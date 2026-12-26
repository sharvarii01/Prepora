import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../config/database";
import { Role, Session, User } from "../models";
import { recordAuditLog } from "../services/audit.service";
import { seedRbacDefaults } from "../services/rbac-seed.service";

/**
 * Safe local CLI utility to promote an existing account to Administrator
 * without exposing any insecure public privilege-escalation API endpoint.
 *
 * Usage: npx tsx src/scripts/promote-admin.ts <email>
 */
async function main(): Promise<void> {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: npx tsx src/scripts/promote-admin.ts <user-email>");
    process.exit(1);
  }

  const dbState = await connectDatabase();
  if (dbState !== "connected") {
    console.error("Failed to connect to MongoDB.");
    process.exit(1);
  }

  try {
    await seedRbacDefaults();

    const adminRole = await Role.findOne({ name: "administrator" });
    if (!adminRole) {
      throw new Error("Administrator role not found after seeding.");
    }

    const user = await User.findOne({ email });
    if (!user) {
      console.error(`No user found with email '${email}'.`);
      process.exit(1);
    }

    const previousRole = user.role;
    user.role = adminRole.name;
    user.roleId = adminRole._id as mongoose.Types.ObjectId;
    await user.save();

    await Session.updateMany(
      { userId: user._id, isRevoked: false },
      { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: "cli_role_promotion" } }
    );

    await recordAuditLog({
      actorId: null,
      actorEmail: "system-cli",
      actorRole: "system",
      action: "role.promoted_via_cli",
      resourceType: "user",
      resourceId: String(user._id),
      outcome: "success",
      details: { targetEmail: user.email, previousRole, newRole: "administrator" },
    });

    console.info(
      `[OK] Promoted '${user.email}' from '${previousRole}' to 'administrator'. Please sign in again.`
    );
  } finally {
    await disconnectDatabase();
  }
}

void main();
