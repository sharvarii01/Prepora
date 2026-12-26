import type { Request, Response } from "express";
import { recordAuditLog } from "../services/audit.service";
import * as rbacService from "../services/rbac.service";
import { ApiError } from "../utils/ApiError";
import { sendResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const getMyPermissions = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  sendResponse(res, 200, "Resolved permissions retrieved.", {
    role: req.auth.user.role,
    hierarchyLevel: req.auth.hierarchyLevel,
    permissions: req.auth.permissions,
  });
});

export const listPermissions = asyncHandler(async (_req: Request, res: Response) => {
  const permissions = await rbacService.listPermissions();
  sendResponse(res, 200, "Permissions retrieved.", { permissions });
});

export const listRoles = asyncHandler(async (_req: Request, res: Response) => {
  const roles = await rbacService.listRolesWithPermissions();
  sendResponse(res, 200, "Roles retrieved.", { roles });
});

export const createRole = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const body = req.body as {
    name: string;
    displayName: string;
    description: string;
    hierarchyLevel: number;
    permissionKeys: string[];
  };

  const role = await rbacService.createCustomRole({
    actor: req.auth.user,
    actorHierarchy: req.auth.hierarchyLevel,
    ...body,
  });

  await recordAuditLog({
    req,
    action: "role.created",
    resourceType: "role",
    resourceId: role.id,
    details: { name: role.name, permissions: role.permissions },
  });

  sendResponse(res, 201, `Role '${role.displayName}' created.`, { role });
});

export const syncRolePermissions = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { roleId } = req.params as { roleId: string };
  const { permissionKeys } = req.body as { permissionKeys: string[] };

  const result = await rbacService.syncRolePermissions({
    actor: req.auth.user,
    actorHierarchy: req.auth.hierarchyLevel,
    roleId,
    permissionKeys,
  });

  await recordAuditLog({
    req,
    action: "role.permissions_updated",
    resourceType: "role",
    resourceId: result.roleId,
    details: {
      roleName: result.roleName,
      previousCount: result.previousPermissions.length,
      newCount: result.permissions.length,
      permissions: result.permissions,
    },
  });

  sendResponse(res, 200, `Permissions updated for role '${result.roleName}'.`, result);
});

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const search = req.query.search as string | undefined;
  const role = req.query.role as string | undefined;

  const result = await rbacService.listUsers({ page, limit, search, role });
  sendResponse(res, 200, "Users retrieved.", { users: result.items }, result.meta);
});

export const assignUserRole = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { userId } = req.params as { userId: string };
  const { roleName } = req.body as { roleName: string };

  const result = await rbacService.assignUserRole({
    actor: req.auth.user,
    actorHierarchy: req.auth.hierarchyLevel,
    targetUserId: userId,
    roleName,
  });

  await recordAuditLog({
    req,
    action: "role.assigned",
    resourceType: "user",
    resourceId: userId,
    details: {
      targetEmail: result.user.email,
      previousRole: result.previousRole,
      newRole: result.newRole,
    },
  });

  sendResponse(
    res,
    200,
    `Role updated from '${result.previousRole}' to '${result.newRole}'. Active sessions revoked.`,
    result
  );
});

export const updateUserStatus = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { userId } = req.params as { userId: string };
  const { isActive } = req.body as { isActive: boolean };

  const result = await rbacService.updateUserStatus({
    actor: req.auth.user,
    targetUserId: userId,
    isActive,
  });

  await recordAuditLog({
    req,
    action: isActive ? "user.activated" : "user.deactivated",
    resourceType: "user",
    resourceId: userId,
    details: { targetEmail: result.user.email },
  });

  sendResponse(
    res,
    200,
    isActive ? "User account activated." : "User account deactivated and sessions revoked.",
    result
  );
});

export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { userId } = req.params as { userId: string };

  const deleted = await rbacService.deleteUserAccount({
    actor: req.auth.user,
    targetUserId: userId,
  });

  await recordAuditLog({
    req,
    action: "user.deleted",
    resourceType: "user",
    resourceId: deleted.id,
    details: { targetEmail: deleted.email, targetRole: deleted.role },
  });

  sendResponse(res, 200, "User account removed.", { deleted });
});

export const listMentors = asyncHandler(async (_req: Request, res: Response) => {
  const mentors = await rbacService.listMentors();
  sendResponse(res, 200, "Mentors retrieved.", { mentors });
});

export const listMentorAssignments = asyncHandler(async (_req: Request, res: Response) => {
  const assignments = await rbacService.listMentorAssignments();
  sendResponse(res, 200, "Mentor assignments retrieved.", { assignments });
});

export const assignMentor = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { mentorId, studentId, notes } = req.body as {
    mentorId: string;
    studentId: string;
    notes?: string;
  };

  const assignment = await rbacService.assignMentorToStudent({
    actor: req.auth.user,
    mentorId,
    studentId,
    notes,
  });

  await recordAuditLog({
    req,
    action: "mentor.assigned",
    resourceType: "mentor_assignment",
    resourceId: assignment.id,
    details: {
      mentorEmail: assignment.mentor.email,
      studentEmail: assignment.student.email,
    },
  });

  sendResponse(res, 201, "Student assigned to mentor successfully.", { assignment });
});

export const unassignMentor = asyncHandler(async (req: Request, res: Response) => {
  const { assignmentId } = req.params as { assignmentId: string };
  const removed = await rbacService.unassignMentor(assignmentId);

  await recordAuditLog({
    req,
    action: "mentor.unassigned",
    resourceType: "mentor_assignment",
    resourceId: removed.id,
    details: { mentorId: removed.mentorId, studentId: removed.studentId },
  });

  sendResponse(res, 200, "Mentor assignment removed.", { removed });
});

export const listAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const outcome = req.query.outcome as string | undefined;
  const action = req.query.action as string | undefined;

  const result = await rbacService.listAuditLogs({ page, limit, outcome, action });
  sendResponse(res, 200, "Audit logs retrieved.", { logs: result.items }, result.meta);
});
