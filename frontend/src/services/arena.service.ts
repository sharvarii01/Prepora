import { apiRequest } from "@/services/api";
import type { InterviewDifficulty } from "@/types/interview";
import type {
  AchievementItem,
  ArenaOverviewPayload,
  ChallengeCadence,
  ChallengeCategory,
  ChallengeDetailPayload,
  ChallengeEvaluationData,
  ChallengeItem,
  LeaderboardRow,
  LeaderboardScope,
  UnlockedBadgeNotice,
  UserArenaStatsPayload,
} from "@/types/arena";

export async function fetchArenaOverview() {
  const { payload } = await apiRequest<ArenaOverviewPayload>("/challenges/arena", {
    cache: "no-store",
  });
  return payload.data;
}

export async function fetchChallengesList(params?: {
  category?: string;
  cadence?: string;
  difficulty?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.category && params.category !== "all") qs.set("category", params.category);
  if (params?.cadence && params.cadence !== "all") qs.set("cadence", params.cadence);
  if (params?.difficulty && params.difficulty !== "all") qs.set("difficulty", params.difficulty);
  qs.set("page", String(params?.page ?? 1));
  qs.set("limit", String(params?.limit ?? 12));

  const { payload } = await apiRequest<{ challenges: ChallengeItem[] }>(
    `/challenges?${qs.toString()}`,
    { cache: "no-store" }
  );
  return {
    items: payload.data.challenges,
    meta: payload.meta as { page: number; limit: number; total: number; totalPages: number },
  };
}

export async function generateChallenge(input: {
  category: ChallengeCategory;
  cadence: ChallengeCadence;
  difficulty: InterviewDifficulty;
}) {
  const { payload } = await apiRequest<{ challenge: ChallengeItem }>("/challenges/generate", {
    method: "POST",
    body: input,
    timeoutMs: 45_000,
  });
  return payload.data.challenge;
}

export async function fetchChallengeDetail(challengeId: string) {
  const { payload } = await apiRequest<ChallengeDetailPayload>(
    `/challenges/${encodeURIComponent(challengeId)}`,
    { cache: "no-store" }
  );
  return payload.data;
}

export async function submitChallengeSolution(
  challengeId: string,
  input: { responseText: string; timeTakenSeconds: number }
) {
  const { payload } = await apiRequest<{
    submission: { id: string; submittedAt: string };
    evaluation: ChallengeEvaluationData;
    newlyUnlocked: UnlockedBadgeNotice[];
    stats: {
      totalXp: number;
      level: number;
      currentStreak: number;
      weeklyCompletedCount: number;
      weeklyGoal: number;
      globalRank: number | null;
    };
  }>(`/challenges/${encodeURIComponent(challengeId)}/submit`, {
    method: "POST",
    body: input,
    timeoutMs: 60_000,
  });
  return payload.data;
}

export async function fetchLeaderboard(params: {
  scope: LeaderboardScope;
  category?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  qs.set("scope", params.scope);
  if (params.scope === "category" && params.category) qs.set("category", params.category);
  qs.set("page", String(params.page ?? 1));
  qs.set("limit", String(params.limit ?? 15));

  const { payload } = await apiRequest<{ entries: LeaderboardRow[] }>(
    `/challenges/leaderboard?${qs.toString()}`,
    { cache: "no-store" }
  );
  return {
    items: payload.data.entries,
    meta: payload.meta as {
      scope: LeaderboardScope;
      periodKey: string;
      category: string;
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    },
  };
}

export async function fetchAchievements() {
  const { payload } = await apiRequest<{ achievements: AchievementItem[] }>(
    "/challenges/achievements",
    { cache: "no-store" }
  );
  return payload.data.achievements;
}

export async function fetchMyArenaStats() {
  const { payload } = await apiRequest<UserArenaStatsPayload>("/challenges/stats/me", {
    cache: "no-store",
  });
  return payload.data;
}
