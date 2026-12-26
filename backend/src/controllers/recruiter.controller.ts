import type { Request, Response } from "express";
import type {
  ExperienceLevel,
  InterviewDifficulty,
  InterviewRoundType,
} from "../models";
import * as recruiterService from "../services/recruiter.service";
import { ApiError } from "../utils/ApiError";
import { sendResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const getCatalog = asyncHandler(async (_req: Request, res: Response) => {
  const catalog = await recruiterService.getCatalog();
  sendResponse(res, 200, "Recruiter simulator catalog loaded.", catalog);
});

export const listSessions = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const data = await recruiterService.listUserSessions(String(req.auth.user._id));
  sendResponse(res, 200, "Simulation history retrieved.", data);
});

export const createSession = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const body = req.body as {
    companySlug: string;
    targetRole: string;
    experienceLevel: ExperienceLevel;
    difficulty: InterviewDifficulty;
    durationMinutes: number;
    selectedRounds: InterviewRoundType[];
    questionsPerRound: number;
  };

  const result = await recruiterService.createCompanySession({
    userId: String(req.auth.user._id),
    ...body,
  });
  sendResponse(res, 201, `${result.company.name} simulation started.`, result);
});

export const getSession = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { sessionId } = req.params as { sessionId: string };
  const detail = await recruiterService.getSessionDetail(String(req.auth.user._id), sessionId);
  sendResponse(res, 200, "Simulation session loaded.", detail);
});

export const submitAnswer = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { sessionId } = req.params as { sessionId: string };
  const { questionId, answerText, timeTakenSeconds } = req.body as {
    questionId: string;
    answerText: string;
    timeTakenSeconds: number;
  };

  const result = await recruiterService.submitCompanyAnswer({
    userId: String(req.auth.user._id),
    sessionId,
    questionId,
    answerText,
    timeTakenSeconds,
  });
  sendResponse(
    res,
    200,
    result.completed
      ? "Final round evaluated and simulation report generated."
      : "Answer evaluated and next simulation question generated.",
    result
  );
});

export const skipQuestion = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { sessionId } = req.params as { sessionId: string };
  const { questionId, timeTakenSeconds } = req.body as {
    questionId: string;
    timeTakenSeconds: number;
  };

  const result = await recruiterService.skipCompanyQuestion({
    userId: String(req.auth.user._id),
    sessionId,
    questionId,
    timeTakenSeconds,
  });
  sendResponse(
    res,
    200,
    result.completed
      ? "Question skipped and simulation report generated."
      : "Question skipped. Advancing simulation.",
    result
  );
});

export const endSession = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { sessionId } = req.params as { sessionId: string };
  const result = await recruiterService.endCompanySession(String(req.auth.user._id), sessionId);
  sendResponse(res, 200, "Simulation ended and report generated.", result);
});

export const retrySession = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { sessionId } = req.params as { sessionId: string };
  const result = await recruiterService.retryCompanySession(String(req.auth.user._id), sessionId);
  sendResponse(res, 201, `Retry attempt #${result.session.attemptNumber} started.`, result);
});
