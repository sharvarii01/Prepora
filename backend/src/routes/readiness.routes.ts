import { Router } from "express";
import multer from "multer";
import { PERMISSIONS } from "../config/permissions";
import * as readinessController from "../controllers/readiness.controller";
import {
  requireAuth,
  requireDatabaseReady,
  verifyCsrf,
} from "../middleware/auth.middleware";
import { requirePermission } from "../middleware/rbac.middleware";
import { validateRequest } from "../middleware/validateRequest";
import { ApiError } from "../utils/ApiError";
import {
  generateRoadmapSchema,
  roadmapProgressParamsSchema,
  skillSelfAssessmentSchema,
  updateReadinessConfigSchema,
  updateRoadmapProgressSchema,
  uploadResumeBodySchema,
} from "../validators/readiness.validator";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max PDF
    files: 1,
  },
  fileFilter(_req, file, cb) {
    if (file.mimetype === "application/pdf" || file.originalname.toLowerCase().endsWith(".pdf")) {
      cb(null, true);
      return;
    }
    cb(ApiError.badRequest("Only PDF resume files (.pdf) are allowed.", undefined, "INVALID_FILE_TYPE"));
  },
});

const readinessRouter = Router();

readinessRouter.use(requireDatabaseReady, requireAuth);

// Candidate readiness dashboard & history
readinessRouter.get(
  "/dashboard",
  requirePermission(PERMISSIONS.READINESS_TRACK),
  readinessController.getDashboard
);

// Resume PDF upload & AI analysis
readinessRouter.post(
  "/resume",
  verifyCsrf,
  requirePermission(PERMISSIONS.RESUME_UPLOAD),
  upload.single("resume"),
  validateRequest({ body: uploadResumeBodySchema }),
  readinessController.uploadResume
);

// Skill assessment & deterministic recalculation
readinessRouter.post(
  "/skills/assess",
  verifyCsrf,
  requirePermission(PERMISSIONS.READINESS_TRACK),
  validateRequest({ body: skillSelfAssessmentSchema }),
  readinessController.submitSkillAssessment
);

readinessRouter.post(
  "/recalculate",
  verifyCsrf,
  requirePermission(PERMISSIONS.READINESS_TRACK),
  readinessController.recalculateReadiness
);

// Personalized learning roadmap & progress tracking
readinessRouter.post(
  "/roadmap",
  verifyCsrf,
  requirePermission(PERMISSIONS.READINESS_TRACK),
  validateRequest({ body: generateRoadmapSchema }),
  readinessController.generateRoadmap
);

readinessRouter.patch(
  "/roadmap/:roadmapId/items/:itemId",
  verifyCsrf,
  requirePermission(PERMISSIONS.READINESS_TRACK),
  validateRequest({ params: roadmapProgressParamsSchema, body: updateRoadmapProgressSchema }),
  readinessController.updateRoadmapProgress
);

// Admin-configurable weights & classification rules
readinessRouter.get("/config", readinessController.getConfig);
readinessRouter.patch(
  "/config",
  verifyCsrf,
  requirePermission(PERMISSIONS.PLATFORM_MANAGE),
  validateRequest({ body: updateReadinessConfigSchema }),
  readinessController.updateConfig
);

export default readinessRouter;
