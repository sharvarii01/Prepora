import { publicEnv } from "@/lib/env";
import { ApiClientError, apiRequest, attemptCookieRefresh } from "@/services/api";
import type { ApiErrorResponse, ApiResponse } from "@/types";
import type {
  CandidateTrack,
  ClassificationThresholds,
  LearningRoadmapData,
  PlacementReadinessData,
  ReadinessDashboardPayload,
  ReadinessWeights,
  ResumeAnalysisData,
  SkillAssessmentData,
  SkillCategory,
} from "@/types/readiness";

function readCsrfCookie(): string | null {
  if (typeof document === "undefined") return null;
  const match = /(?:^|;\s*)prepora_csrf=([^;]+)/.exec(document.cookie);
  return match ? decodeURIComponent(match[1]) : null;
}

export async function fetchReadinessDashboard() {
  const { payload } = await apiRequest<ReadinessDashboardPayload>("/readiness/dashboard", {
    cache: "no-store",
  });
  return payload.data;
}

export async function uploadResumePdf(params: {
  file: File;
  targetTrack: CandidateTrack;
  targetRole: string;
}) {
  const formData = new FormData();
  formData.append("resume", params.file);
  formData.append("targetTrack", params.targetTrack);
  formData.append("targetRole", params.targetRole);

  const executeUpload = async () => {
    const csrfToken = readCsrfCookie();
    return fetch(`${publicEnv.apiUrl}/readiness/resume`, {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
      },
      body: formData,
    });
  };

  let response = await executeUpload();
  // m5: Retry once after refreshing an expired access cookie on 401
  if (response.status === 401) {
    const refreshed = await attemptCookieRefresh();
    if (refreshed) {
      response = await executeUpload();
    }
  }

  const json = (await response.json().catch(() => null)) as
    | ApiResponse<{
        resume: ResumeAnalysisData;
        readiness: { readiness: PlacementReadinessData; assessment: SkillAssessmentData };
      }>
    | ApiErrorResponse
    | null;

  if (!json) {
    throw new ApiClientError(`Unexpected server response (HTTP ${response.status}).`, response.status);
  }
  if (!response.ok || json.success === false) {
    const err = json as ApiErrorResponse;
    throw new ApiClientError(
      err.error?.message || "Failed to analyze PDF resume.",
      response.status,
      err.error?.code || "UPLOAD_ERROR"
    );
  }

  return json.data;
}

export async function submitSkillSelfAssessment(
  ratings: Array<{ category: SkillCategory; score: number }>
) {
  const { payload } = await apiRequest<{
    readiness: PlacementReadinessData;
    assessment: SkillAssessmentData;
  }>("/readiness/skills/assess", {
    method: "POST",
    body: { ratings },
  });
  return payload.data;
}

export async function recalculateReadinessScore() {
  const { payload } = await apiRequest<{
    readiness: PlacementReadinessData;
    assessment: SkillAssessmentData;
  }>("/readiness/recalculate", { method: "POST" });
  return payload.data;
}

export async function generateLearningRoadmap(input: {
  candidateTrack: CandidateTrack;
  targetRole: string;
}) {
  const { payload } = await apiRequest<{
    roadmap: LearningRoadmapData;
    progress: [];
  }>("/readiness/roadmap", {
    method: "POST",
    body: input,
    timeoutMs: 60_000,
  });
  return payload.data;
}

export async function toggleRoadmapItem(
  roadmapId: string,
  itemId: string,
  completed: boolean
) {
  const { payload } = await apiRequest<{ completedCount: number; totalItems: number }>(
    `/readiness/roadmap/${encodeURIComponent(roadmapId)}/items/${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",
      body: { completed },
    }
  );
  return payload.data;
}

export async function fetchReadinessConfig() {
  const { payload } = await apiRequest<{
    weights: ReadinessWeights;
    thresholds: ClassificationThresholds;
    updatedAt: string;
  }>("/readiness/config", { cache: "no-store" });
  return payload.data;
}

export async function saveReadinessConfig(input: {
  weights: ReadinessWeights;
  thresholds: ClassificationThresholds;
}) {
  const { payload } = await apiRequest<{
    weights: ReadinessWeights;
    thresholds: ClassificationThresholds;
  }>("/readiness/config", {
    method: "PATCH",
    body: input,
  });
  return payload;
}
