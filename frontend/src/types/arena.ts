import type { InterviewDifficulty } from "@/types/interview";

export type ChallengeCategory =
  | "hr"
  | "technical"
  | "aptitude"
  | "domain_specific"
  | "dsa"
  | "communication";

export type ChallengeCadence = "daily" | "weekly" | "custom";
export type LeaderboardScope = "global" | "weekly" | "monthly" | "category";

export interface ChallengeItem {
  id: string;
  title: string;
  description: string;
  promptText: string;
  category: ChallengeCategory;
  categoryLabel: string;
  cadence: ChallengeCadence;
  difficulty: InterviewDifficulty;
  baseXp: number;
  periodKey: string;
  startsAt: string;
  deadlineAt: string;
  isExpired: boolean;
  participantCount: number;
  hasSubmitted: boolean;
  createdAt: string;
}

export interface ArenaStatsSummary {
  totalXp: number;
  level: number;
  nextLevelXp: number;
  currentStreak: number;
  longestStreak: number;
  weeklyCompletedCount: number;
  weeklyGoal: number;
  totalChallengesCompleted: number;
  averageScore: number;
  globalRank: number | null;
  unlockedBadgesCount?: number;
  totalBadgesCount?: number;
}

export interface ArenaOverviewPayload {
  ai: { provider: "groq" | "google-gemini"; model: string; configured: boolean };
  categories: Array<{ key: ChallengeCategory; label: string }>;
  dailyChallenges: ChallengeItem[];
  weeklyChallenges: ChallengeItem[];
  stats: ArenaStatsSummary;
}

export interface ChallengeEvaluationData {
  correctness: number;
  technicalUnderstanding: number;
  problemSolving: number;
  responseQuality: number;
  communication: number;
  overallScore: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  xpAwarded: number;
  bonusXp?: number;
  xpBreakdown: {
    baseXp: number;
    difficultyMultiplier: number;
    scoreFactor: number;
    streakBonus: number;
  };
  evaluatedByProvider: string;
  evaluatedAt?: string;
}

export interface UnlockedBadgeNotice {
  key: string;
  name: string;
  description: string;
  rarity: string;
  xpReward: number;
}

export interface ChallengeDetailPayload {
  challenge: ChallengeItem;
  submission: {
    id: string;
    responseText: string;
    timeTakenSeconds: number;
    submittedAt: string;
  } | null;
  evaluation: ChallengeEvaluationData | null;
}

export interface LeaderboardRow {
  rank: number;
  userId: string;
  username: string;
  totalXp: number;
  level: number;
  challengesCompleted: number;
  averageScore: number;
  currentStreak: number;
}

export interface AchievementItem {
  id: string;
  key: string;
  name: string;
  description: string;
  icon: string;
  rarity: "common" | "rare" | "epic";
  criteriaLabel: string;
  xpReward: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface ChallengeHistoryEntry {
  submissionId: string;
  challengeId: string;
  title: string;
  category: ChallengeCategory;
  categoryLabel: string;
  cadence: ChallengeCadence;
  difficulty: InterviewDifficulty;
  overallScore: number | null;
  xpAwarded: number;
  submittedAt: string;
}

export interface UserArenaStatsPayload {
  summary: ArenaStatsSummary;
  categoryBreakdown: Array<{
    category: string;
    label: string;
    challengesCompleted: number;
    averageScore: number;
    totalXp: number;
  }>;
  rankingHistory: Array<{
    rank: number;
    totalXp: number;
    averageScore: number;
    challengesCompleted: number;
    recordedAt: string;
  }>;
  challengeHistory?: ChallengeHistoryEntry[];
}

/**
 * Named rank tier derived purely from existing user level (no new DB collection).
 */
export function getRankTier(level: number): {
  name: "Bronze" | "Silver" | "Gold" | "Platinum" | "Diamond";
  variant: "secondary" | "outline" | "warning" | "accent" | "success";
} {
  if (level >= 12) return { name: "Diamond", variant: "success" };
  if (level >= 8) return { name: "Platinum", variant: "accent" };
  if (level >= 5) return { name: "Gold", variant: "warning" };
  if (level >= 3) return { name: "Silver", variant: "outline" };
  return { name: "Bronze", variant: "secondary" };
}
