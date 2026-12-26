import type { NextFunction, Request, Response } from "express";
import type { PermissionKey } from "../config/permissions";
import { recordAuditLog } from "../services/audit.service";
import { isStudentAssignedToMentor } from "../services/rbac.service";
import { ApiError } from "../utils/ApiError";

export function hasPermission(userPermissions: string[], required: string): boolean {
  return userPermissions.includes(required);
}

/**
 * Ensures the authenticated user holds a specific permission resolved server-side.
 * Records an audit log whenever access is denied.
 */
export function requirePermission(permission: PermissionKey | string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(ApiError.unauthorized("Authentication required.", "AUTH_REQUIRED"));
      return;
    }

    if (hasPermission(req.auth.permissions, permission)) {
      next();
      return;
    }

    void recordAuditLog({
      req,
      action: "access.denied",
      resourceType: "permission",
      resourceId: permission,
      outcome: "denied",
      details: { method: req.method, path: req.originalUrl, requiredPermission: permission },
    });

    next(
      ApiError.forbidden(
        "You do not have permission to perform this action.",
        "PERMISSION_DENIED"
      )
    );
  };
}

export function requireAnyPermission(permissions: Array<PermissionKey | string>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(ApiError.unauthorized("Authentication required.", "AUTH_REQUIRED"));
      return;
    }

    if (permissions.some((p) => hasPermission(req.auth!.permissions, p))) {
      next();
      return;
    }

    void recordAuditLog({
      req,
      action: "access.denied",
      resourceType: "permission",
      resourceId: permissions.join(","),
      outcome: "denied",
      details: { method: req.method, path: req.originalUrl, requiredAny: permissions },
    });

    next(
      ApiError.forbidden(
        "You do not have permission to access this resource.",
        "PERMISSION_DENIED"
      )
    );
  };
}

export function requireRole(allowedRoles: string | string[]) {
  const normalizedAllowed = (Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles]).map(
    (r) => r.toLowerCase().trim()
  );

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(ApiError.unauthorized("Authentication required.", "AUTH_REQUIRED"));
      return;
    }

    if (normalizedAllowed.includes(req.auth.user.role.toLowerCase())) {
      next();
      return;
    }

    void recordAuditLog({
      req,
      action: "access.denied",
      resourceType: "role",
      resourceId: normalizedAllowed.join(","),
      outcome: "denied",
      details: { method: req.method, path: req.originalUrl },
    });

    next(ApiError.forbidden("Access restricted for your account role.", "ROLE_FORBIDDEN"));
  };
}

/**
 * Enforces mentor-student data isolation: allows access only if the student
 * is actively assigned to the requesting mentor, OR the user explicitly holds
 * the broad override permission (e.g., mentor:students_read_all).
 */
export function requireAssignedStudentOrPermission(
  studentIdParam: string,
  broadPermission: PermissionKey | string
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.auth) {
        next(ApiError.unauthorized("Authentication required.", "AUTH_REQUIRED"));
        return;
      }

      if (hasPermission(req.auth.permissions, broadPermission)) {
        next();
        return;
      }

      const studentId = req.params[studentIdParam];
      if (!studentId) {
        next(ApiError.badRequest("Student identifier is required."));
        return;
      }

      // Allow students to read their own resource if calling a shared endpoint
      if (String(req.auth.user._id) === studentId) {
        next();
        return;
      }

      const assigned = await isStudentAssignedToMentor(String(req.auth.user._id), studentId);
      if (assigned) {
        next();
        return;
      }

      await recordAuditLog({
        req,
        action: "access.denied",
        resourceType: "student",
        resourceId: studentId,
        outcome: "denied",
        details: { reason: "student_not_assigned_to_mentor", path: req.originalUrl },
      });

      next(
        ApiError.forbidden(
          "You can only access records for students assigned to you.",
          "STUDENT_NOT_ASSIGNED"
        )
      );
    } catch (error) {
      next(error);
    }
  };
}
