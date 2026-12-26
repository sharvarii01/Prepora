import mongoose from "mongoose";
import { PROTECTED_ADMIN_PERMISSIONS } from "../config/permissions";
import {
  AuditLog,
  LeaderboardEntry,
  MentorAssignment,
  Permission,
  RankingHistory,
  Role,
  RolePermission,
  Session,
  User,
  UserAchievement,
  UserStreak,
  toSafeUser,
  type IUser,
} from "../models";
import { ApiError } from "../utils/ApiError";

interface CachedRolePermissions {
  roleId: string;
  hierarchyLevel: number;
  permissions: Set<string>;
  expiresAt: number;
}

const CACHE_TTL_MS = 30_000;
const rolePermissionCache = new Map<string, CachedRolePermissions>();

export function invalidateRoleCache(roleName?: string): void {
  if (roleName) {
    rolePermissionCache.delete(roleName.toLowerCase());
    return;
  }
  rolePermissionCache.clear();
}

export async function resolveRolePermissions(roleName: string): Promise<{
  roleId: string | null;
  hierarchyLevel: number;
  permissions: string[];
}> {
  const normalized = roleName.toLowerCase().trim();
  const cached = rolePermissionCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      roleId: cached.roleId,
      hierarchyLevel: cached.hierarchyLevel,
      permissions: Array.from(cached.permissions),
    };
  }

  const role = await Role.findOne({ name: normalized, isActive: true }).lean();
  if (!role) {
    return { roleId: null, hierarchyLevel: 0, permissions: [] };
  }

  const mappings = await RolePermission.find({ roleId: role._id })
    .populate<{ permissionId: { key: string } | null }>("permissionId", "key")
    .lean();

  const keys = new Set<string>();
  for (const m of mappings) {
    if (m.permissionId && typeof m.permissionId === "object" && "key" in m.permissionId) {
      keys.add(m.permissionId.key);
    }
  }

  rolePermissionCache.set(normalized, {
    roleId: String(role._id),
    hierarchyLevel: role.hierarchyLevel,
    permissions: keys,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return {
    roleId: String(role._id),
    hierarchyLevel: role.hierarchyLevel,
    permissions: Array.from(keys),
  };
}

export async function listPermissions() {
  const items = await Permission.find().sort({ category: 1, key: 1 }).lean();
  return items.map((p) => ({
    id: String(p._id),
    key: p.key,
    name: p.name,
    category: p.category,
    description: p.description,
    isSystem: p.isSystem,
  }));
}

export async function listRolesWithPermissions() {
  const [roles, mappings, userCounts] = await Promise.all([
    Role.find().sort({ hierarchyLevel: -1, name: 1 }).lean(),
    RolePermission.find()
      .populate<{ permissionId: { key: string } | null }>("permissionId", "key")
      .lean(),
    User.aggregate<{ _id: string; count: number }>([
      { $group: { _id: "$role", count: { $sum: 1 } } },
    ]),
  ]);

  const countByRole = new Map(userCounts.map((c) => [c._id, c.count]));
  const permsByRoleId = new Map<string, string[]>();

  for (const m of mappings) {
    const rid = String(m.roleId);
    const key = m.permissionId && typeof m.permissionId === "object" ? m.permissionId.key : null;
    if (!key) continue;
    const list = permsByRoleId.get(rid) ?? [];
    list.push(key);
    permsByRoleId.set(rid, list);
  }

  return roles.map((r) => ({
    id: String(r._id),
    name: r.name,
    displayName: r.displayName,
    description: r.description,
    isSystem: r.isSystem,
    hierarchyLevel: r.hierarchyLevel,
    isActive: r.isActive,
    userCount: countByRole.get(r.name) ?? 0,
    permissions: (permsByRoleId.get(String(r._id)) ?? []).sort(),
  }));
}

export async function createCustomRole(params: {
  actor: IUser;
  actorHierarchy: number;
  name: string;
  displayName: string;
  description: string;
  hierarchyLevel: number;
  permissionKeys: string[];
}) {
  if (params.hierarchyLevel >= params.actorHierarchy && params.actor.role !== "administrator") {
    throw ApiError.forbidden(
      "Cannot create a role with equal or higher privilege level than your own.",
      "PRIVILEGE_ESCALATION_BLOCKED"
    );
  }

  const normalizedName = params.name.toLowerCase().trim();
  const exists = await Role.findOne({ name: normalizedName });
  if (exists) {
    throw ApiError.conflict(`Role '${normalizedName}' already exists.`, "ROLE_ALREADY_EXISTS");
  }

  const normalizedKeys = params.permissionKeys.map((k) => k.toLowerCase().trim());
  if (params.actor.role !== "administrator" && normalizedKeys.length > 0) {
    const { permissions: actorPerms } = await resolveRolePermissions(params.actor.role);
    const actorPermSet = new Set(actorPerms);
    const disallowed = normalizedKeys.filter((k) => !actorPermSet.has(k));
    if (disallowed.length > 0) {
      throw ApiError.forbidden(
        "Cannot grant permissions you do not hold.",
        "PRIVILEGE_ESCALATION_BLOCKED"
      );
    }
  }

  const permissions = await Permission.find({ key: { $in: normalizedKeys } }).lean();
  const role = await Role.create({
    name: normalizedName,
    displayName: params.displayName.trim(),
    description: params.description.trim(),
    hierarchyLevel: Math.min(params.hierarchyLevel, 99),
    isSystem: false,
    isActive: true,
  });

  if (permissions.length > 0) {
    await RolePermission.insertMany(
      permissions.map((p) => ({
        roleId: role._id,
        permissionId: p._id,
        grantedBy: params.actor._id,
      }))
    );
  }

  invalidateRoleCache();

  return {
    id: String(role._id),
    name: role.name,
    displayName: role.displayName,
    description: role.description,
    hierarchyLevel: role.hierarchyLevel,
    isSystem: role.isSystem,
    permissions: permissions.map((p) => p.key).sort(),
  };
}

export async function syncRolePermissions(params: {
  actor: IUser;
  actorHierarchy: number;
  roleId: string;
  permissionKeys: string[];
}) {
  const role = await Role.findById(params.roleId);
  if (!role) {
    throw ApiError.notFound("Role not found.", "ROLE_NOT_FOUND");
  }

  if (role.hierarchyLevel > params.actorHierarchy) {
    throw ApiError.forbidden(
      "Cannot modify permissions for a role with higher privilege level.",
      "PRIVILEGE_ESCALATION_BLOCKED"
    );
  }

  const requestedKeys = new Set(params.permissionKeys.map((k) => k.toLowerCase().trim()));

  if (params.actor.role !== "administrator") {
    if (role.name === params.actor.role.toLowerCase().trim()) {
      throw ApiError.forbidden(
        "You cannot edit your own role's permissions.",
        "PRIVILEGE_ESCALATION_BLOCKED"
      );
    }
    const { permissions: actorPerms } = await resolveRolePermissions(params.actor.role);
    const actorPermSet = new Set(actorPerms);
    const disallowed = Array.from(requestedKeys).filter((k) => !actorPermSet.has(k));
    if (disallowed.length > 0) {
      throw ApiError.forbidden(
        "Cannot grant permissions you do not hold.",
        "PRIVILEGE_ESCALATION_BLOCKED"
      );
    }
  }

  // Protect core administrator permissions so admins cannot lock themselves out
  if (role.name === "administrator") {
    for (const protectedKey of PROTECTED_ADMIN_PERMISSIONS) {
      requestedKeys.add(protectedKey);
    }
  }

  const validPermissions = await Permission.find({
    key: { $in: Array.from(requestedKeys) },
  }).lean();

  const previousMappings = await RolePermission.find({ roleId: role._id })
    .populate<{ permissionId: { key: string } | null }>("permissionId", "key")
    .lean();
  const previousKeys = previousMappings
    .map((m) => (m.permissionId && typeof m.permissionId === "object" ? m.permissionId.key : null))
    .filter((k): k is string => Boolean(k))
    .sort();

  await RolePermission.deleteMany({ roleId: role._id });
  if (validPermissions.length > 0) {
    await RolePermission.insertMany(
      validPermissions.map((p) => ({
        roleId: role._id,
        permissionId: p._id,
        grantedBy: params.actor._id,
      }))
    );
  }

  invalidateRoleCache(role.name);

  return {
    roleId: String(role._id),
    roleName: role.name,
    previousPermissions: previousKeys,
    permissions: validPermissions.map((p) => p.key).sort(),
  };
}

export async function listUsers(params: {
  page: number;
  limit: number;
  search?: string;
  role?: string;
}) {
  const safePage = Math.max(1, params.page);
  const safeLimit = Math.min(100, Math.max(1, params.limit));
  const skip = (safePage - 1) * safeLimit;

  const filter: Record<string, unknown> = {};
  if (params.role && params.role !== "all") {
    filter.role = params.role.toLowerCase().trim();
  }
  if (params.search && params.search.trim().length > 0) {
    const escaped = params.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [{ fullName: regex }, { email: regex }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit),
    User.countDocuments(filter),
  ]);

  return {
    items: users.map(toSafeUser),
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function assignUserRole(params: {
  actor: IUser;
  actorHierarchy: number;
  targetUserId: string;
  roleName: string;
}) {
  const targetUser = await User.findById(params.targetUserId);
  if (!targetUser) {
    throw ApiError.notFound("Target user not found.", "USER_NOT_FOUND");
  }

  const targetRole = await Role.findOne({ name: params.roleName.toLowerCase().trim(), isActive: true });
  if (!targetRole) {
    throw ApiError.notFound(`Role '${params.roleName}' not found.`, "ROLE_NOT_FOUND");
  }

  const currentTargetRole = await Role.findOne({ name: targetUser.role }).lean();
  const currentTargetLevel = currentTargetRole?.hierarchyLevel ?? 0;

  if (
    targetRole.hierarchyLevel > params.actorHierarchy ||
    currentTargetLevel > params.actorHierarchy
  ) {
    throw ApiError.forbidden(
      "Cannot assign or modify roles above your own privilege level.",
      "PRIVILEGE_ESCALATION_BLOCKED"
    );
  }

  if (String(targetUser._id) === String(params.actor._id) && targetRole.name !== targetUser.role) {
    if (params.actor.role !== "administrator") {
      throw ApiError.forbidden(
        "You cannot change your own role.",
        "PRIVILEGE_ESCALATION_BLOCKED"
      );
    }
    throw ApiError.badRequest(
      "You cannot change your own role.",
      undefined,
      "CANNOT_MODIFY_SELF_ROLE"
    );
  }

  if (params.actor.role !== "administrator") {
    const [{ permissions: actorPerms }, { permissions: targetRolePerms }] = await Promise.all([
      resolveRolePermissions(params.actor.role),
      resolveRolePermissions(targetRole.name),
    ]);
    const actorPermSet = new Set(actorPerms);
    const disallowed = targetRolePerms.filter((k) => !actorPermSet.has(k));
    if (disallowed.length > 0) {
      throw ApiError.forbidden(
        "Cannot assign a role containing permissions you do not hold.",
        "PRIVILEGE_ESCALATION_BLOCKED"
      );
    }
  }

  if (targetUser.role === "administrator" && targetRole.name !== "administrator") {
    const activeAdmins = await User.countDocuments({ role: "administrator", isActive: true });
    if (activeAdmins <= 1) {
      throw ApiError.badRequest(
        "Cannot demote the last active Administrator account.",
        undefined,
        "LAST_ADMIN_PROTECTED"
      );
    }
  }

  const previousRole = targetUser.role;
  targetUser.role = targetRole.name;
  targetUser.roleId = targetRole._id as mongoose.Types.ObjectId;
  await targetUser.save();

  // Revoke existing sessions so updated permissions take effect immediately on next login
  await Session.updateMany(
    { userId: targetUser._id, isRevoked: false },
    {
      $set: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: "role_updated",
      },
    }
  );

  // If moving away from mentor role, mark active mentor assignments inactive
  if (previousRole === "mentor" && targetRole.name !== "mentor") {
    await MentorAssignment.updateMany(
      { mentorId: targetUser._id, status: "active" },
      { $set: { status: "inactive", endedAt: new Date() } }
    );
  }

  return {
    user: toSafeUser(targetUser),
    previousRole,
    newRole: targetRole.name,
  };
}

export async function updateUserStatus(params: {
  actor: IUser;
  targetUserId: string;
  isActive: boolean;
}) {
  const targetUser = await User.findById(params.targetUserId);
  if (!targetUser) {
    throw ApiError.notFound("Target user not found.", "USER_NOT_FOUND");
  }

  if (String(targetUser._id) === String(params.actor._id) && !params.isActive) {
    throw ApiError.badRequest(
      "You cannot deactivate your own account.",
      undefined,
      "CANNOT_DEACTIVATE_SELF"
    );
  }

  if (targetUser.role === "administrator" && !params.isActive) {
    const activeAdmins = await User.countDocuments({ role: "administrator", isActive: true });
    if (activeAdmins <= 1) {
      throw ApiError.badRequest(
        "Cannot deactivate the last active Administrator account.",
        undefined,
        "LAST_ADMIN_PROTECTED"
      );
    }
  }

  const previousStatus = targetUser.isActive;
  targetUser.isActive = params.isActive;
  await targetUser.save();

  if (!params.isActive) {
    await Session.updateMany(
      { userId: targetUser._id, isRevoked: false },
      {
        $set: {
          isRevoked: true,
          revokedAt: new Date(),
          revokedReason: "account_deactivated",
        },
      }
    );
  }

  return {
    user: toSafeUser(targetUser),
    previousStatus,
    newStatus: params.isActive,
  };
}

export async function deleteUserAccount(params: { actor: IUser; targetUserId: string }) {
  const targetUser = await User.findById(params.targetUserId);
  if (!targetUser) {
    throw ApiError.notFound("Target user not found.", "USER_NOT_FOUND");
  }

  if (String(targetUser._id) === String(params.actor._id)) {
    throw ApiError.badRequest("You cannot delete your own account.", undefined, "CANNOT_DELETE_SELF");
  }

  if (targetUser.role === "administrator") {
    const activeAdmins = await User.countDocuments({ role: "administrator", isActive: true });
    if (activeAdmins <= 1) {
      throw ApiError.badRequest(
        "Cannot delete the last Administrator account.",
        undefined,
        "LAST_ADMIN_PROTECTED"
      );
    }
  }

  const deletedSummary = { id: String(targetUser._id), email: targetUser.email, role: targetUser.role };

  await Promise.all([
    Session.deleteMany({ userId: targetUser._id }),
    MentorAssignment.deleteMany({
      $or: [{ mentorId: targetUser._id }, { studentId: targetUser._id }],
    }),
    LeaderboardEntry.deleteMany({ userId: targetUser._id }),
    RankingHistory.deleteMany({ userId: targetUser._id }),
    UserStreak.deleteMany({ userId: targetUser._id }),
    UserAchievement.deleteMany({ userId: targetUser._id }),
    User.deleteOne({ _id: targetUser._id }),
  ]);

  return deletedSummary;
}

export async function getRoleNamesWithPermission(permissionKey: string): Promise<string[]> {
  const perm = await Permission.findOne({ key: permissionKey.toLowerCase().trim() }).select("_id").lean();
  if (!perm) return [];
  const mappings = await RolePermission.find({ permissionId: perm._id })
    .populate<{ roleId: { name: string; isActive: boolean } | null }>("roleId", "name isActive")
    .lean();
  return mappings
    .filter((m) => m.roleId && typeof m.roleId === "object" && m.roleId.isActive)
    .map((m) => m.roleId!.name);
}

export async function listMentors() {
  const mentorRoleNames = await getRoleNamesWithPermission("dashboard:mentor");
  const mentors = await User.find({
    role: { $in: mentorRoleNames },
    isActive: true,
  }).sort({ fullName: 1 });
  const counts = await MentorAssignment.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
    { $match: { status: "active" } },
    { $group: { _id: "$mentorId", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  return mentors.map((m) => ({
    ...toSafeUser(m),
    assignedStudentCount: countMap.get(String(m._id)) ?? 0,
  }));
}

export async function listMentorAssignments() {
  const items = await MentorAssignment.find({ status: "active" })
    .populate<{ mentorId: IUser | null }>("mentorId", "fullName email role isActive")
    .populate<{ studentId: IUser | null }>("studentId", "fullName email role isActive")
    .populate<{ assignedBy: IUser | null }>("assignedBy", "fullName email")
    .sort({ assignedAt: -1 })
    .lean();

  return items
    .filter((item) => item.mentorId && item.studentId)
    .map((item) => ({
      id: String(item._id),
      mentor: {
        id: String(item.mentorId!._id),
        fullName: item.mentorId!.fullName,
        email: item.mentorId!.email,
      },
      student: {
        id: String(item.studentId!._id),
        fullName: item.studentId!.fullName,
        email: item.studentId!.email,
      },
      assignedBy: item.assignedBy
        ? { id: String(item.assignedBy._id), fullName: item.assignedBy.fullName }
        : null,
      notes: item.notes,
      status: item.status,
      assignedAt: item.assignedAt.toISOString(),
    }));
}

export async function assignMentorToStudent(params: {
  actor: IUser;
  mentorId: string;
  studentId: string;
  notes?: string;
}) {
  if (params.mentorId === params.studentId) {
    throw ApiError.badRequest(
      "A user cannot be assigned as their own mentor.",
      undefined,
      "INVALID_ASSIGNMENT"
    );
  }

  const [mentor, student] = await Promise.all([
    User.findById(params.mentorId),
    User.findById(params.studentId),
  ]);

  if (!mentor || !mentor.isActive) {
    throw ApiError.notFound("Mentor account not found or inactive.", "MENTOR_NOT_FOUND");
  }
  const [{ permissions: mentorPerms }, { permissions: studentPerms }] = await Promise.all([
    resolveRolePermissions(mentor.role),
    student && student.isActive
      ? resolveRolePermissions(student.role)
      : Promise.resolve<{ permissions: string[] }>({ permissions: [] }),
  ]);
  if (!mentorPerms.includes("dashboard:mentor")) {
    throw ApiError.badRequest(
      "Selected mentor account does not hold the dashboard:mentor permission.",
      undefined,
      "INVALID_MENTOR_ROLE"
    );
  }
  if (!student || !student.isActive) {
    throw ApiError.notFound("Student account not found or inactive.", "STUDENT_NOT_FOUND");
  }
  if (!studentPerms.includes("dashboard:student")) {
    throw ApiError.badRequest(
      "Selected target account does not hold the dashboard:student permission.",
      undefined,
      "INVALID_STUDENT_ROLE"
    );
  }

  const assignment = await MentorAssignment.findOneAndUpdate(
    { mentorId: mentor._id, studentId: student._id },
    {
      $set: {
        assignedBy: params.actor._id,
        status: "active",
        notes: params.notes?.trim() ?? "",
        assignedAt: new Date(),
        endedAt: null,
      },
    },
    { upsert: true, new: true }
  );

  return {
    id: String(assignment._id),
    mentor: { id: String(mentor._id), fullName: mentor.fullName, email: mentor.email },
    student: { id: String(student._id), fullName: student.fullName, email: student.email },
    notes: assignment.notes,
    status: assignment.status,
    assignedAt: assignment.assignedAt.toISOString(),
  };
}

export async function unassignMentor(assignmentId: string) {
  const assignment = await MentorAssignment.findById(assignmentId);
  if (!assignment || assignment.status === "inactive") {
    throw ApiError.notFound("Active mentor assignment not found.", "ASSIGNMENT_NOT_FOUND");
  }

  assignment.status = "inactive";
  assignment.endedAt = new Date();
  await assignment.save();

  return {
    id: String(assignment._id),
    mentorId: String(assignment.mentorId),
    studentId: String(assignment.studentId),
  };
}

export async function isStudentAssignedToMentor(
  mentorId: string,
  studentId: string
): Promise<boolean> {
  const exists = await MentorAssignment.exists({
    mentorId,
    studentId,
    status: "active",
  });
  return Boolean(exists);
}

export async function listAuditLogs(params: {
  page: number;
  limit: number;
  outcome?: string;
  action?: string;
}) {
  const safePage = Math.max(1, params.page);
  const safeLimit = Math.min(100, Math.max(1, params.limit));
  const skip = (safePage - 1) * safeLimit;

  const filter: Record<string, unknown> = {};
  if (params.outcome && params.outcome !== "all") {
    filter.outcome = params.outcome;
  }
  if (params.action && params.action.trim().length > 0) {
    filter.action = params.action.trim();
  }

  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items: items.map((entry) => ({
      id: String(entry._id),
      actorEmail: entry.actorEmail,
      actorRole: entry.actorRole,
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId,
      outcome: entry.outcome,
      details: entry.details ?? null,
      ipAddress: entry.ipAddress,
      createdAt: entry.createdAt.toISOString(),
    })),
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}
