import { Router } from "express";
import { PERMISSIONS } from "../config/permissions";
import * as recruiterController from "../controllers/recruiter.controller";
import {
  requireAuth,
  requireDatabaseReady,
  verifyCsrf,
} from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/rbac.middleware";
import { validateRequest } from "../middleware/validateRequest";
import {
  companyAnswerSchema,
  companySkipSchema,
  createCompanySessionSchema,
  sessionIdParamsSchema,
} from "../validators/recruiter.validator";

const recruiterRouter = Router();

recruiterRouter.use(requireDatabaseReady, requireAuth, requirePermission(PERMISSIONS.SIMULATION_ACCESS));

recruiterRouter.get("/companies", recruiterController.getCatalog);
recruiterRouter.get("/sessions", recruiterController.listSessions);
recruiterRouter.post(
  "/sessions",
  verifyCsrf,
  validateRequest({ body: createCompanySessionSchema }),
  recruiterController.createSession
);
recruiterRouter.get(
  "/sessions/:sessionId",
  validateRequest({ params: sessionIdParamsSchema }),
  recruiterController.getSession
);
recruiterRouter.post(
  "/sessions/:sessionId/answer",
  verifyCsrf,
  validateRequest({ params: sessionIdParamsSchema, body: companyAnswerSchema }),
  recruiterController.submitAnswer
);
recruiterRouter.post(
  "/sessions/:sessionId/skip",
  verifyCsrf,
  validateRequest({ params: sessionIdParamsSchema, body: companySkipSchema }),
  recruiterController.skipQuestion
);
recruiterRouter.post(
  "/sessions/:sessionId/end",
  verifyCsrf,
  validateRequest({ params: sessionIdParamsSchema }),
  recruiterController.endSession
);
recruiterRouter.post(
  "/sessions/:sessionId/retry",
  verifyCsrf,
  validateRequest({ params: sessionIdParamsSchema }),
  recruiterController.retrySession
);

export default recruiterRouter;
