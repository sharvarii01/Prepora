import { apiRequest } from "@/services/api";
import type {
  AnswerEvaluation,
  InterviewAnswerItem,
  InterviewDetailPayload,
  InterviewDifficulty,
  InterviewEngineStatus,
  InterviewQuestionItem,
  InterviewReportData,
  InterviewSummary,
} from "@/types/interview";

export async function fetchInterviewEngineStatus() {
  const { payload } = await apiRequest<InterviewEngineStatus>("/interviews/status", {
    cache: "no-store",
  });
  return payload.data;
}

export async function fetchInterviews() {
  const { payload } = await apiRequest<{ interviews: InterviewSummary[] }>("/interviews", {
    cache: "no-store",
  });
  return payload.data.interviews;
}

export async function createInterview(input: {
  domains: string[];
  difficulty: InterviewDifficulty;
  durationMinutes: number;
  totalQuestions: number;
}) {
  const { payload } = await apiRequest<{
    interview: InterviewSummary;
    currentQuestion: InterviewQuestionItem;
  }>("/interviews", {
    method: "POST",
    body: input,
    timeoutMs: 45_000,
  });
  return payload.data;
}

export async function fetchInterviewDetail(interviewId: string) {
  const { payload } = await apiRequest<InterviewDetailPayload>(
    `/interviews/${encodeURIComponent(interviewId)}`,
    { cache: "no-store" }
  );
  return payload.data;
}

export async function submitAnswer(
  interviewId: string,
  input: { questionId: string; answerText: string; timeTakenSeconds: number }
) {
  const { payload } = await apiRequest<{
    interview: InterviewSummary;
    evaluation: AnswerEvaluation;
    answer: InterviewAnswerItem;
    nextQuestion: InterviewQuestionItem | null;
    completed: boolean;
    report: InterviewReportData | null;
  }>(`/interviews/${encodeURIComponent(interviewId)}/answer`, {
    method: "POST",
    body: input,
    timeoutMs: 60_000,
  });
  return payload.data;
}

export async function skipInterviewQuestion(
  interviewId: string,
  input: { questionId: string; timeTakenSeconds: number }
) {
  const { payload } = await apiRequest<{
    interview: InterviewSummary;
    nextQuestion: InterviewQuestionItem | null;
    completed: boolean;
    report: InterviewReportData | null;
    reason: string;
  }>(`/interviews/${encodeURIComponent(interviewId)}/skip`, {
    method: "POST",
    body: input,
    timeoutMs: 45_000,
  });
  return payload.data;
}

export async function endInterview(interviewId: string) {
  const { payload } = await apiRequest<{
    interview: InterviewSummary;
    report: InterviewReportData;
  }>(`/interviews/${encodeURIComponent(interviewId)}/end`, {
    method: "POST",
    timeoutMs: 45_000,
  });
  return payload.data;
}
