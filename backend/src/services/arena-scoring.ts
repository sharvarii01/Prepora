import type { ChallengeCadence, InterviewDifficulty } from "../models";

export const ARENA_SCORING_CONFIG = {
  baseXpByCadence: {
    daily: 60,
    weekly: 120,
    custom: 80,
  } satisfies Record<ChallengeCadence, number>,
  difficultyMultiplier: {
    beginner: 1.0,
    intermediate: 1.4,
    advanced: 1.8,
  } satisfies Record<InterviewDifficulty, number>,
  maxStreakBonusPercent: 25,
  streakBonusPerDayPercent: 5,
} as const;

export function getBaseXp(cadence: ChallengeCadence): number {
  return ARENA_SCORING_CONFIG.baseXpByCadence[cadence];
}

export function getLevelForXp(totalXp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(Math.max(0, totalXp) / 100)) + 1);
}

export function getXpForNextLevel(level: number): number {
  return level * level * 100;
}

export function getDayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getMonthKey(date = new Date()): string {
  return date.toISOString().slice(0, 7);
}

export function getIsoWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function computeUpdatedStreak(
  lastActiveDay: string | null,
  currentStreak: number,
  todayKey = getDayKey()
): number {
  if (!lastActiveDay) return 1;
  if (lastActiveDay === todayKey) return Math.max(1, currentStreak);

  const prev = new Date(`${lastActiveDay}T00:00:00Z`).getTime();
  const today = new Date(`${todayKey}T00:00:00Z`).getTime();
  const diffDays = Math.round((today - prev) / 86_400_000);

  if (diffDays === 1) {
    return currentStreak + 1;
  }
  return 1;
}

/**
 * Server-side deterministic XP formula preventing manipulation:
 * XP = round(baseXp * difficultyMultiplier * (0.4 + 0.8 * score/100) * (1 + streakBonus))
 */
export function calculateChallengeXp(params: {
  baseXp: number;
  difficulty: InterviewDifficulty;
  overallScore: number;
  streakAfterCompletion: number;
}): {
  xpAwarded: number;
  xpBreakdown: {
    baseXp: number;
    difficultyMultiplier: number;
    scoreFactor: number;
    streakBonus: number;
  };
} {
  const clampedScore = Math.max(0, Math.min(100, Math.round(params.overallScore)));
  const difficultyMultiplier = ARENA_SCORING_CONFIG.difficultyMultiplier[params.difficulty];
  const scoreFactor = Number((0.4 + (clampedScore / 100) * 0.8).toFixed(2));
  const streakPct = Math.min(
    ARENA_SCORING_CONFIG.maxStreakBonusPercent,
    Math.max(0, params.streakAfterCompletion - 1) * ARENA_SCORING_CONFIG.streakBonusPerDayPercent
  );
  const streakBonus = Number((streakPct / 100).toFixed(2));

  const xpAwarded = Math.max(
    10,
    Math.round(params.baseXp * difficultyMultiplier * scoreFactor * (1 + streakBonus))
  );

  return {
    xpAwarded,
    xpBreakdown: {
      baseXp: params.baseXp,
      difficultyMultiplier,
      scoreFactor,
      streakBonus,
    },
  };
}
