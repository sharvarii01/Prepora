import { Router } from "express";
import { PERMISSIONS } from "../config/permissions";
import * as rbacController from "../controllers/rbac.controller";
import {
  requireAuth,
  requireDatabaseReady,
  verifyCsrf,
} from "../middleware/auth.middleware";
import { requireAnyPermission, requirePermission } from "../middleware/rbac.middleware";
import { validateRequest } from "../middleware/validateRequest";
import {
  assignMentorSchema,
  assignUserRoleSchema,
  assignmentIdParamsSchema,
  auditLogsQuerySchema,
  createRoleSchema,
  listUsersQuerySchema,
  roleIdParamsSchema,
  syncRolePermissionsSchema,
  updateUserStatusSchema,
  userIdParamsSchema,
} from "../validators/rbac.validator";

const rbacRouter = Router();

rbacRouter.use(requireDatabaseReady, requireAuth);

// Self permission lookup
rbacRouter.get("/permissions/me", rbacController.getMyPermissions);

// Permission & Role catalog management
rbacRouter.get(
  "/permissions",
  requirePermission(PERMISSIONS.PERMISSION_READ),
  rbacController.listPermissions
);
rbacRouter.get("/roles", requirePermission(PERMISSIONS.ROLE_READ), rbacController.listRoles);
rbacRouter.post(
  "/roles",
  verifyCsrf,
  requirePermission(PERMISSIONS.ROLE_MANAGE),
  validateRequest({ body: createRoleSchema }),
  rbacController.createRole
);
rbacRouter.patch(
  "/roles/:roleId/permissions",
  verifyCsrf,
  requirePermission(PERMISSIONS.PERMISSION_MANAGE),
  validateRequest({ params: roleIdParamsSchema, body: syncRolePermissionsSchema }),
  rbacController.syncRolePermissions
);

// User administration
rbacRouter.get(
  "/users",
  requirePermission(PERMISSIONS.USER_READ),
  validateRequest({ query: listUsersQuerySchema }),
  rbacController.listUsers
);
rbacRouter.patch(
  "/users/:userId/role",
  verifyCsrf,
  requirePermission(PERMISSIONS.ROLE_MANAGE),
  validateRequest({ params: userIdParamsSchema, body: assignUserRoleSchema }),
  rbacController.assignUserRole
);
rbacRouter.patch(
  "/users/:userId/status",
  verifyCsrf,
  requirePermission(PERMISSIONS.USER_MANAGE_STATUS),
  validateRequest({ params: userIdParamsSchema, body: updateUserStatusSchema }),
  rbacController.updateUserStatus
);
rbacRouter.delete(
  "/users/:userId",
  verifyCsrf,
  requirePermission(PERMISSIONS.USER_DELETE),
  validateRequest({ params: userIdParamsSchema }),
  rbacController.deleteUser
);

// Mentor management & assignments
rbacRouter.get(
  "/mentors",
  requireAnyPermission([PERMISSIONS.MENTOR_ASSIGN, PERMISSIONS.USER_READ]),
  rbacController.listMentors
);
rbacRouter.get(
  "/mentor-assignments",
  requirePermission(PERMISSIONS.MENTOR_ASSIGN),
  rbacController.listMentorAssignments
);
rbacRouter.post(
  "/mentor-assignments",
  verifyCsrf,
  requirePermission(PERMISSIONS.MENTOR_ASSIGN),
  validateRequest({ body: assignMentorSchema }),
  rbacController.assignMentor
);
rbacRouter.delete(
  "/mentor-assignments/:assignmentId",
  verifyCsrf,
  requirePermission(PERMISSIONS.MENTOR_ASSIGN),
  validateRequest({ params: assignmentIdParamsSchema }),
  rbacController.unassignMentor
);

// Audit logs
rbacRouter.get(
  "/audit-logs",
  requirePermission(PERMISSIONS.AUDIT_READ),
  validateRequest({ query: auditLogsQuerySchema }),
  rbacController.listAuditLogs
);

export default rbacRouter;
