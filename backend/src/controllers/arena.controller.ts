import type { Request, Response } from "express";
import type {
  ChallengeCadence,
  ChallengeCategory,
  InterviewDifficulty,
  LeaderboardScope,
} from "../models";
import * as arenaService from "../services/arena.service";
import { ApiError } from "../utils/ApiError";
import { sendResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const getArenaOverview = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const data = await arenaService.getArenaOverview(String(req.auth.user._id));
  sendResponse(res, 200, "Peer Challenge Arena overview loaded.", data);
});

export const listChallenges = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const result = await arenaService.listChallenges({
    userId: String(req.auth.user._id),
    category: req.query.category as string | undefined,
    cadence: req.query.cadence as string | undefined,
    difficulty: req.query.difficulty as string | undefined,
    page: Number(req.query.page ?? 1),
    limit: Number(req.query.limit ?? 20),
  });
  sendResponse(res, 200, "Challenges retrieved.", { challenges: result.items }, result.meta);
});

export const generateChallenge = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { category, cadence, difficulty } = req.body as {
    category: ChallengeCategory;
    cadence: ChallengeCadence;
    difficulty: InterviewDifficulty;
  };

  const canManage = req.auth.permissions.includes("challenge:manage");
  const challenge = await arenaService.generateChallenge({
    category,
    cadence,
    difficulty,
    createdByType: canManage ? "admin" : "ai",
    createdByUserId: String(req.auth.user._id),
  });

  sendResponse(res, 201, "AI challenge generated successfully.", { challenge });
});

export const getChallenge = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { challengeId } = req.params as { challengeId: string };
  const detail = await arenaService.getChallengeDetail(String(req.auth.user._id), challengeId);
  sendResponse(res, 200, "Challenge details retrieved.", detail);
});

export const submitChallenge = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { challengeId } = req.params as { challengeId: string };
  const { responseText, timeTakenSeconds } = req.body as {
    responseText: string;
    timeTakenSeconds: number;
  };

  const result = await arenaService.submitChallengeSolution({
    userId: String(req.auth.user._id),
    challengeId,
    responseText,
    timeTakenSeconds,
  });

  sendResponse(res, 201, "Submission evaluated and XP awarded!", result);
});

export const getLeaderboard = asyncHandler(async (req: Request, res: Response) => {
  const result = await arenaService.getLeaderboard({
    scope: (req.query.scope as LeaderboardScope) ?? "global",
    category: (req.query.category as string) ?? "all",
    page: Number(req.query.page ?? 1),
    limit: Number(req.query.limit ?? 20),
  });
  sendResponse(res, 200, "Leaderboard retrieved.", { entries: result.items }, result.meta);
});

export const getAchievements = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const achievements = await arenaService.getUserAchievements(String(req.auth.user._id));
  sendResponse(res, 200, "Achievements retrieved.", { achievements });
});

export const getMyStats = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const stats = await arenaService.getUserArenaStats(String(req.auth.user._id));
  sendResponse(res, 200, "User arena statistics retrieved.", stats);
});
