import { Router } from "express";
import { PERMISSIONS } from "../config/permissions";
import * as dashboardController from "../controllers/dashboard.controller";
import { requireAuth, requireDatabaseReady, verifyCsrf } from "../middleware/auth.middleware";
import {
  requireAssignedStudentOrPermission,
  requirePermission,
} from "../middleware/rbac.middleware";
import { validateRequest } from "../middleware/validateRequest";
import { mentorFeedbackSchema, studentIdParamsSchema } from "../validators/rbac.validator";

const dashboardRouter = Router();

dashboardRouter.use(requireDatabaseReady, requireAuth);

dashboardRouter.get(
  "/student",
  requirePermission(PERMISSIONS.DASHBOARD_STUDENT),
  dashboardController.getStudentDashboard
);

dashboardRouter.get(
  "/mentor",
  requirePermission(PERMISSIONS.DASHBOARD_MENTOR),
  dashboardController.getMentorDashboard
);

dashboardRouter.get(
  "/mentor/students/:studentId",
  requirePermission(PERMISSIONS.MENTOR_STUDENTS_READ),
  validateRequest({ params: studentIdParamsSchema }),
  requireAssignedStudentOrPermission("studentId", PERMISSIONS.MENTOR_STUDENTS_READ_ALL),
  dashboardController.getMentorStudentDetail
);

dashboardRouter.patch(
  "/mentor/students/:studentId/feedback",
  verifyCsrf,
  requirePermission(PERMISSIONS.MENTOR_FEEDBACK),
  validateRequest({ params: studentIdParamsSchema, body: mentorFeedbackSchema }),
  requireAssignedStudentOrPermission("studentId", PERMISSIONS.MENTOR_STUDENTS_READ_ALL),
  dashboardController.updateMentorStudentFeedback
);

dashboardRouter.get(
  "/admin",
  requirePermission(PERMISSIONS.DASHBOARD_ADMIN),
  dashboardController.getAdminDashboard
);

export default dashboardRouter;
