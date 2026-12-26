import { Router } from "express";
import { PERMISSIONS } from "../config/permissions";
import * as interviewController from "../controllers/interview.controller";
import {
  requireAuth,
  requireDatabaseReady,
  verifyCsrf,
} from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/rbac.middleware";
import { validateRequest } from "../middleware/validateRequest";
import {
  createInterviewSchema,
  interviewIdParamsSchema,
  skipQuestionSchema,
  submitAnswerSchema,
} from "../validators/interview.validator";

const interviewRouter = Router();

interviewRouter.use(requireDatabaseReady, requireAuth);

interviewRouter.get("/status", interviewController.getStatus);

interviewRouter.get(
  "/",
  requirePermission(PERMISSIONS.INTERVIEW_READ),
  interviewController.listInterviews
);

interviewRouter.post(
  "/",
  verifyCsrf,
  requirePermission(PERMISSIONS.INTERVIEW_CREATE),
  validateRequest({ body: createInterviewSchema }),
  interviewController.createInterview
);

interviewRouter.get(
  "/:interviewId",
  requirePermission(PERMISSIONS.INTERVIEW_READ),
  validateRequest({ params: interviewIdParamsSchema }),
  interviewController.getInterview
);

interviewRouter.post(
  "/:interviewId/answer",
  verifyCsrf,
  requirePermission(PERMISSIONS.INTERVIEW_CREATE),
  validateRequest({ params: interviewIdParamsSchema, body: submitAnswerSchema }),
  interviewController.submitAnswer
);

interviewRouter.post(
  "/:interviewId/skip",
  verifyCsrf,
  requirePermission(PERMISSIONS.INTERVIEW_CREATE),
  validateRequest({ params: interviewIdParamsSchema, body: skipQuestionSchema }),
  interviewController.skipQuestion
);

interviewRouter.post(
  "/:interviewId/end",
  verifyCsrf,
  requirePermission(PERMISSIONS.INTERVIEW_CREATE),
  validateRequest({ params: interviewIdParamsSchema }),
  interviewController.endInterview
);

export default interviewRouter;
