import type { Request, Response } from "express";
import type {
  CandidateTrack,
  IClassificationThresholds,
  IReadinessWeights,
  SkillCategory,
} from "../models";
import { recordAuditLog } from "../services/audit.service";
import * as readinessService from "../services/readiness.service";
import { ApiError } from "../utils/ApiError";
import { sendResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const getDashboard = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const data = await readinessService.getReadinessDashboard(String(req.auth.user._id));
  sendResponse(res, 200, "Placement readiness dashboard loaded.", data);
});

export const uploadResume = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  if (!req.file) {
    throw ApiError.badRequest("Please attach a PDF resume file.", undefined, "FILE_REQUIRED");
  }

  const targetTrack = (req.body.targetTrack ?? "fresher") as CandidateTrack;
  const targetRole = String(req.body.targetRole ?? "Software Engineer").trim();

  const result = await readinessService.uploadAndAnalyzeResume({
    userId: String(req.auth.user._id),
    fileBuffer: req.file.buffer,
    originalFileName: req.file.originalname,
    fileSizeBytes: req.file.size,
    targetTrack,
    targetRole,
  });

  sendResponse(res, 201, "Resume analyzed and placement readiness updated.", result);
});

export const submitSkillAssessment = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { ratings } = req.body as {
    ratings: Array<{ category: SkillCategory; score: number }>;
  };

  await readinessService.computeSkillAssessment(String(req.auth.user._id), ratings);
  const result = await readinessService.recalculatePlacementReadiness(
    String(req.auth.user._id),
    "skill_assessment"
  );

  sendResponse(res, 200, "Skill assessment updated and readiness recalculated.", result);
});

export const recalculateReadiness = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const result = await readinessService.recalculatePlacementReadiness(
    String(req.auth.user._id),
    "manual_recalculate"
  );
  sendResponse(res, 200, "Placement readiness score recalculated.", result);
});

export const generateRoadmap = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { candidateTrack, targetRole } = req.body as {
    candidateTrack: CandidateTrack;
    targetRole: string;
  };

  const result = await readinessService.generatePersonalizedRoadmap({
    userId: String(req.auth.user._id),
    candidateTrack,
    targetRole,
  });
  sendResponse(res, 201, "Personalized learning roadmap generated.", result);
});

export const updateRoadmapProgress = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { roadmapId, itemId } = req.params as { roadmapId: string; itemId: string };
  const { completed, notes } = req.body as { completed: boolean; notes?: string };

  const result = await readinessService.updateRoadmapItemProgress({
    userId: String(req.auth.user._id),
    roadmapId,
    itemId,
    completed,
    notes,
  });
  sendResponse(res, 200, "Roadmap progress updated.", result);
});

export const getConfig = asyncHandler(async (_req: Request, res: Response) => {
  const config = await readinessService.getOrCreateReadinessConfig();
  sendResponse(res, 200, "Readiness scoring configuration loaded.", {
    weights: config.weights,
    thresholds: config.thresholds,
    updatedAt: config.updatedAt.toISOString(),
  });
});

export const updateConfig = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { weights, thresholds } = req.body as {
    weights: IReadinessWeights;
    thresholds: IClassificationThresholds;
  };

  const updated = await readinessService.updateReadinessConfig({
    actorId: String(req.auth.user._id),
    weights,
    thresholds,
  });

  await recordAuditLog({
    req,
    action: "readiness.config_updated",
    resourceType: "platform",
    resourceId: "readiness_config",
    details: { weights, thresholds },
  });

  sendResponse(res, 200, "Readiness weights and thresholds updated.", updated);
});
