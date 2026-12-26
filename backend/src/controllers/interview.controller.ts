import type { Request, Response } from "express";
import type { InterviewDifficulty } from "../models";
import * as interviewService from "../services/interview.service";
import { ApiError } from "../utils/ApiError";
import { sendResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const getStatus = asyncHandler(async (_req: Request, res: Response) => {
  const status = interviewService.getEngineStatus();
  sendResponse(res, 200, "Interview engine status retrieved.", status);
});

export const createInterview = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const body = req.body as {
    domains: string[];
    difficulty: InterviewDifficulty;
    durationMinutes: number;
    totalQuestions: number;
  };

  const result = await interviewService.createInterviewSession({
    userId: String(req.auth.user._id),
    ...body,
  });

  sendResponse(res, 201, "Adaptive interview started.", result);
});

export const listInterviews = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const interviews = await interviewService.listUserInterviews(String(req.auth.user._id));
  sendResponse(res, 200, "Interview sessions retrieved.", { interviews });
});

export const getInterview = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { interviewId } = req.params as { interviewId: string };
  const detail = await interviewService.getInterviewDetail(String(req.auth.user._id), interviewId);
  sendResponse(res, 200, "Interview session loaded.", detail);
});

export const submitAnswer = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { interviewId } = req.params as { interviewId: string };
  const { questionId, answerText, timeTakenSeconds } = req.body as {
    questionId: string;
    answerText: string;
    timeTakenSeconds: number;
  };

  const result = await interviewService.submitInterviewAnswer({
    userId: String(req.auth.user._id),
    interviewId,
    questionId,
    answerText,
    timeTakenSeconds,
  });

  sendResponse(
    res,
    200,
    result.completed
      ? "Final answer evaluated and interview report generated."
      : "Answer evaluated and next adaptive question generated.",
    result
  );
});

export const skipQuestion = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { interviewId } = req.params as { interviewId: string };
  const { questionId, timeTakenSeconds } = req.body as {
    questionId: string;
    timeTakenSeconds: number;
  };

  const result = await interviewService.skipInterviewQuestion({
    userId: String(req.auth.user._id),
    interviewId,
    questionId,
    timeTakenSeconds,
  });

  sendResponse(
    res,
    200,
    result.completed
      ? "Question skipped and interview report generated."
      : "Question skipped. Next question generated.",
    result
  );
});

export const endInterview = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { interviewId } = req.params as { interviewId: string };
  const result = await interviewService.endInterviewEarly(String(req.auth.user._id), interviewId);
  sendResponse(res, 200, "Interview ended and report generated.", result);
});
