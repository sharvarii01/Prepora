import { apiRequest } from "@/services/api";
import type { InterviewAnswerItem, InterviewDifficulty } from "@/types/interview";
import type {
  CompanyEvaluation,
  CompanyProfileItem,
  CompanyQuestionItem,
  CompanyReportData,
  CompanySessionDetail,
  CompanySessionSummary,
  CompanySessionsListResponse,
  ExperienceLevel,
  InterviewRoundType,
  RecruiterCatalog,
} from "@/types/recruiter";

export async function fetchRecruiterCatalog() {
  const { payload } = await apiRequest<RecruiterCatalog>("/recruiter/companies", {
    cache: "no-store",
  });
  return payload.data;
}

export async function fetchRecruiterSessions() {
  const { payload } = await apiRequest<CompanySessionsListResponse>("/recruiter/sessions", {
    cache: "no-store",
  });
  return payload.data;
}

export async function createRecruiterSession(input: {
  companySlug: string;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  difficulty: InterviewDifficulty;
  durationMinutes: number;
  selectedRounds: InterviewRoundType[];
  questionsPerRound: number;
}) {
  const { payload } = await apiRequest<{
    session: CompanySessionSummary;
    company: CompanyProfileItem;
  }>("/recruiter/sessions", {
    method: "POST",
    body: input,
    timeoutMs: 45_000,
  });
  return payload.data;
}

export async function fetchRecruiterSessionDetail(sessionId: string) {
  const { payload } = await apiRequest<CompanySessionDetail>(
    `/recruiter/sessions/${encodeURIComponent(sessionId)}`,
    { cache: "no-store" }
  );
  return payload.data;
}

export async function submitRecruiterAnswer(
  sessionId: string,
  input: { questionId: string; answerText: string; timeTakenSeconds: number }
) {
  const { payload } = await apiRequest<{
    session: CompanySessionSummary;
    evaluation: CompanyEvaluation;
    answer: InterviewAnswerItem;
    nextQuestion: CompanyQuestionItem | null;
    completed: boolean;
    report: CompanyReportData | null;
  }>(`/recruiter/sessions/${encodeURIComponent(sessionId)}/answer`, {
    method: "POST",
    body: input,
    timeoutMs: 60_000,
  });
  return payload.data;
}

export async function skipRecruiterQuestion(
  sessionId: string,
  input: { questionId: string; timeTakenSeconds: number }
) {
  const { payload } = await apiRequest<{
    session: CompanySessionSummary;
    nextQuestion: CompanyQuestionItem | null;
    completed: boolean;
    report: CompanyReportData | null;
    reason: string;
  }>(`/recruiter/sessions/${encodeURIComponent(sessionId)}/skip`, {
    method: "POST",
    body: input,
    timeoutMs: 45_000,
  });
  return payload.data;
}

export async function endRecruiterSession(sessionId: string) {
  const { payload } = await apiRequest<{
    session: CompanySessionSummary;
    report: CompanyReportData;
  }>(`/recruiter/sessions/${encodeURIComponent(sessionId)}/end`, {
    method: "POST",
    timeoutMs: 45_000,
  });
  return payload.data;
}

export async function retryRecruiterSession(sessionId: string) {
  const { payload } = await apiRequest<{
    session: CompanySessionSummary;
    company: CompanyProfileItem;
  }>(`/recruiter/sessions/${encodeURIComponent(sessionId)}/retry`, {
    method: "POST",
    timeoutMs: 45_000,
  });
  return payload.data;
}
