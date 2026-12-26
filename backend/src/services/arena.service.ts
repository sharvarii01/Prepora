import mongoose from "mongoose";
import {
  Achievement,
  CHALLENGE_CATEGORIES,
  CHALLENGE_CATEGORY_LABELS,
  Challenge,
  ChallengeEvaluation,
  ChallengeSubmission,
  LeaderboardEntry,
  RankingHistory,
  UserAchievement,
  UserStreak,
  type ChallengeCadence,
  type ChallengeCategory,
  type IChallenge,
  type IUser,
  type InterviewDifficulty,
  type LeaderboardScope,
} from "../models";
import { ApiError } from "../utils/ApiError";
import { aiService } from "./ai";
import {
  evaluateChallengeSubmissionWithAI,
  generateChallengeWithAI,
} from "./arena-ai.service";
import {
  calculateChallengeXp,
  computeUpdatedStreak,
  getBaseXp,
  getDayKey,
  getIsoWeekKey,
  getLevelForXp,
  getMonthKey,
  getXpForNextLevel,
} from "./arena-scoring";

function computePeriodAndDeadline(cadence: ChallengeCadence, now = new Date()) {
  if (cadence === "daily") {
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
    return { periodKey: getDayKey(now), deadlineAt: end };
  }
  if (cadence === "weekly") {
    const end = new Date(now.getTime() + 7 * 86_400_000);
    return { periodKey: getIsoWeekKey(now), deadlineAt: end };
  }
  const end = new Date(now.getTime() + 14 * 86_400_000);
  return { periodKey: getDayKey(now), deadlineAt: end };
}

function serializeChallenge(c: IChallenge, submittedSet?: Set<string>) {
  return {
    id: String(c._id),
    title: c.title,
    description: c.description,
    promptText: c.promptText,
    category: c.category,
    categoryLabel: CHALLENGE_CATEGORY_LABELS[c.category],
    cadence: c.cadence,
    difficulty: c.difficulty,
    baseXp: c.baseXp,
    periodKey: c.periodKey,
    startsAt: c.startsAt.toISOString(),
    deadlineAt: c.deadlineAt.toISOString(),
    isExpired: c.deadlineAt.getTime() <= Date.now(),
    participantCount: c.participantCount,
    hasSubmitted: submittedSet ? submittedSet.has(String(c._id)) : false,
    createdAt: c.createdAt.toISOString(),
  };
}

function getEffectiveCurrentStreak(lastActiveDay: string | null, storedStreak: number): number {
  if (!lastActiveDay || storedStreak <= 0) return 0;
  const todayUtc = new Date(`${getDayKey()}T00:00:00Z`).getTime();
  const lastUtc = new Date(`${lastActiveDay}T00:00:00Z`).getTime();
  const diffDays = Math.round((todayUtc - lastUtc) / 86_400_000);
  // Show 0 if lastActiveDay is before yesterday (UTC)
  return diffDays <= 1 ? storedStreak : 0;
}

async function getOrCreateStreak(userId: string) {
  const weekKey = getIsoWeekKey();
  const existing = await UserStreak.findOne({ userId });
  if (existing) {
    if (existing.weeklyPeriodKey !== weekKey) {
      existing.weeklyPeriodKey = weekKey;
      existing.weeklyCompletedCount = 0;
      await existing.save();
    }
    return existing;
  }

  return UserStreak.create({
    userId,
    weeklyPeriodKey: weekKey,
  });
}

async function computeUserRank(
  userId: string,
  scope: "global" | "weekly" | "monthly",
  periodKey: string
): Promise<number | null> {
  const entry = await LeaderboardEntry.findOne({
    userId,
    scope,
    periodKey,
    category: "all",
  }).lean();
  if (!entry) return null;

  const ahead = await LeaderboardEntry.countDocuments({
    scope,
    periodKey,
    category: "all",
    $or: [
      { totalXp: { $gt: entry.totalXp } },
      { totalXp: entry.totalXp, averageScore: { $gt: entry.averageScore } },
      {
        totalXp: entry.totalXp,
        averageScore: entry.averageScore,
        challengesCompleted: { $gt: entry.challengesCompleted },
      },
    ],
  });

  return ahead + 1;
}

async function upsertLeaderboardBucket(params: {
  userId: mongoose.Types.ObjectId;
  scope: LeaderboardScope;
  periodKey: string;
  category: string;
  xpDelta: number;
  score: number;
  currentStreak: number;
  level: number;
}) {
  const filter = {
    userId: params.userId,
    scope: params.scope,
    periodKey: params.periodKey,
    category: params.category,
  };

  const existing = await LeaderboardEntry.findOne(filter);
  if (!existing) {
    await LeaderboardEntry.create({
      ...filter,
      totalXp: params.xpDelta,
      challengesCompleted: 1,
      totalScoreSum: params.score,
      averageScore: Math.round(params.score),
      currentStreak: params.currentStreak,
      level: params.level,
      lastUpdatedAt: new Date(),
    });
    return;
  }

  existing.totalXp += params.xpDelta;
  existing.challengesCompleted += 1;
  existing.totalScoreSum += params.score;
  existing.averageScore = Math.round(existing.totalScoreSum / existing.challengesCompleted);
  existing.currentStreak = params.currentStreak;
  existing.level = params.level;
  existing.lastUpdatedAt = new Date();
  await existing.save();
}

async function checkAndUnlockAchievements(params: {
  userId: mongoose.Types.ObjectId;
  category: ChallengeCategory;
  overallScore: number;
  streak: {
    currentStreak: number;
    weeklyCompletedCount: number;
    weeklyGoal: number;
    totalChallengesCompleted: number;
    averageScore: number;
    totalXp: number;
  };
}) {
  const allAchievements = await Achievement.find().lean();
  const alreadyUnlocked = await UserAchievement.find({ userId: params.userId })
    .select("achievementKey")
    .lean();
  const unlockedSet = new Set(alreadyUnlocked.map((u) => u.achievementKey));

  const qualifies = (key: string): boolean => {
    switch (key) {
      case "first_challenge":
        return params.streak.totalChallengesCompleted >= 1;
      case "consistency_champion":
        return params.streak.currentStreak >= 3;
      case "week_warrior":
        return params.streak.weeklyCompletedCount >= params.streak.weeklyGoal;
      case "technical_master":
        return params.category === "technical" && params.overallScore >= 85;
      case "problem_solver":
        return (
          (params.category === "dsa" || params.category === "aptitude") &&
          params.overallScore >= 80
        );
      case "communication_ace":
        return (
          (params.category === "communication" || params.category === "hr") &&
          params.overallScore >= 85
        );
      case "interview_pro":
        return params.streak.totalChallengesCompleted >= 10 && params.streak.averageScore >= 75;
      case "xp_centurion":
        return params.streak.totalXp >= 500;
      default:
        return false;
    }
  };

  const newlyUnlocked: Array<{ key: string; name: string; description: string; rarity: string; xpReward: number }> = [];
  let bonusXp = 0;

  for (const ach of allAchievements) {
    if (unlockedSet.has(ach.key)) continue;
    if (!qualifies(ach.key)) continue;

    await UserAchievement.create({
      userId: params.userId,
      achievementId: ach._id,
      achievementKey: ach.key,
      unlockedAt: new Date(),
    });
    bonusXp += ach.xpReward;
    newlyUnlocked.push({
      key: ach.key,
      name: ach.name,
      description: ach.description,
      rarity: ach.rarity,
      xpReward: ach.xpReward,
    });
  }

  return { newlyUnlocked, bonusXp };
}

export async function generateChallenge(params: {
  category: ChallengeCategory;
  cadence: ChallengeCadence;
  difficulty: InterviewDifficulty;
  createdByType: "ai" | "admin";
  createdByUserId: string | null;
}) {
  const recent = await Challenge.find({ category: params.category })
    .sort({ createdAt: -1 })
    .limit(8)
    .select("title")
    .lean();

  const generated = await generateChallengeWithAI({
    category: params.category,
    cadence: params.cadence,
    difficulty: params.difficulty,
    recentTitles: recent.map((r) => r.title),
  });

  const { periodKey, deadlineAt } = computePeriodAndDeadline(params.cadence);

  const challenge = await Challenge.create({
    title: generated.title.trim(),
    description: generated.description.trim(),
    promptText: generated.promptText.trim(),
    category: params.category,
    cadence: params.cadence,
    difficulty: params.difficulty,
    baseXp: getBaseXp(params.cadence),
    expectedKeyPoints: generated.expectedKeyPoints,
    periodKey,
    startsAt: new Date(),
    deadlineAt,
    createdByType: params.createdByType,
    createdByUserId: params.createdByUserId,
    isActive: true,
  });

  return serializeChallenge(challenge);
}

let isGeneratingPeriodPool = false;

/**
 * M6: Ensures one AI-generated daily and one weekly challenge exist per category
 * for the current period. Runs in the background, sequentially (one category at
 * a time) to respect AI rate limits, protected by an in-process mutex and a
 * MongoDB partial unique index. Never blocks the arena page response.
 */
export function ensurePeriodChallengesInBackground(): void {
  if (isGeneratingPeriodPool) return;
  if (!aiService.getStatus().configured) return;

  isGeneratingPeriodPool = true;
  void (async () => {
    try {
      const now = new Date();
      const targets: Array<{ cadence: "daily" | "weekly"; periodKey: string }> = [
        { cadence: "daily", periodKey: getDayKey(now) },
        { cadence: "weekly", periodKey: getIsoWeekKey(now) },
      ];

      for (const target of targets) {
        for (const category of CHALLENGE_CATEGORIES) {
          const exists = await Challenge.exists({
            cadence: target.cadence,
            periodKey: target.periodKey,
            category,
            createdByType: "ai",
            isActive: true,
          });
          if (exists) continue;

          try {
            await generateChallenge({
              category,
              cadence: target.cadence,
              difficulty: target.cadence === "daily" ? "intermediate" : "advanced",
              createdByType: "ai",
              createdByUserId: null,
            });
          } catch (err) {
            const isDup =
              typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;
            if (isDup) continue;
            // Stop this pass on AI errors (e.g. rate limit); a later arena load will retry
            console.warn(
              `[ARENA] Background generation paused at ${target.cadence}/${category}:`,
              err instanceof Error ? err.message : err
            );
            return;
          }
        }
      }
    } finally {
      isGeneratingPeriodPool = false;
    }
  })();
}

export async function getArenaOverview(userId: string) {
  // Non-blocking auto-generation so students always receive daily & weekly challenges
  ensurePeriodChallengesInBackground();
  const streak = await getOrCreateStreak(userId);
  const now = new Date();
  const [activeDaily, activeWeekly, mySubs, globalRank, unlockedCount, totalBadges] =
    await Promise.all([
      Challenge.find({ isActive: true, cadence: "daily", deadlineAt: { $gt: now } })
        .sort({ createdAt: -1 })
        .limit(4),
      Challenge.find({ isActive: true, cadence: "weekly", deadlineAt: { $gt: now } })
        .sort({ createdAt: -1 })
        .limit(4),
      ChallengeSubmission.find({ userId }).select("challengeId").lean(),
      computeUserRank(userId, "global", "all"),
      UserAchievement.countDocuments({ userId }),
      Achievement.countDocuments(),
    ]);

  const submittedSet = new Set(mySubs.map((s) => String(s.challengeId)));
  const ai = aiService.getStatus();

  return {
    ai: { provider: ai.provider, model: ai.model, configured: ai.configured },
    categories: CHALLENGE_CATEGORIES.map((c) => ({ key: c, label: CHALLENGE_CATEGORY_LABELS[c] })),
    dailyChallenges: activeDaily.map((c) => serializeChallenge(c, submittedSet)),
    weeklyChallenges: activeWeekly.map((c) => serializeChallenge(c, submittedSet)),
    stats: {
      totalXp: streak.totalXp,
      level: streak.level,
      nextLevelXp: getXpForNextLevel(streak.level),
      currentStreak: getEffectiveCurrentStreak(streak.lastActiveDay, streak.currentStreak),
      longestStreak: streak.longestStreak,
      weeklyCompletedCount: streak.weeklyCompletedCount,
      weeklyGoal: streak.weeklyGoal,
      totalChallengesCompleted: streak.totalChallengesCompleted,
      averageScore: streak.averageScore,
      globalRank,
      unlockedBadgesCount: unlockedCount,
      totalBadgesCount: totalBadges,
    },
  };
}

export async function listChallenges(params: {
  userId: string;
  category?: string;
  cadence?: string;
  difficulty?: string;
  page: number;
  limit: number;
}) {
  const safePage = Math.max(1, params.page);
  const safeLimit = Math.min(50, Math.max(1, params.limit));
  const skip = (safePage - 1) * safeLimit;

  const filter: Record<string, unknown> = { isActive: true };
  if (params.category && params.category !== "all") filter.category = params.category;
  if (params.cadence && params.cadence !== "all") filter.cadence = params.cadence;
  if (params.difficulty && params.difficulty !== "all") filter.difficulty = params.difficulty;

  const [items, total, mySubs] = await Promise.all([
    Challenge.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit),
    Challenge.countDocuments(filter),
    ChallengeSubmission.find({ userId: params.userId }).select("challengeId").lean(),
  ]);

  const submittedSet = new Set(mySubs.map((s) => String(s.challengeId)));

  return {
    items: items.map((c) => serializeChallenge(c, submittedSet)),
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function getChallengeDetail(userId: string, challengeId: string) {
  const challenge = await Challenge.findById(challengeId);
  if (!challenge || !challenge.isActive) {
    throw ApiError.notFound("Challenge not found.", "CHALLENGE_NOT_FOUND");
  }

  const submission = await ChallengeSubmission.findOne({ challengeId, userId });
  const evaluation = submission
    ? await ChallengeEvaluation.findOne({ submissionId: submission._id })
    : null;

  const submittedSet = submission ? new Set([String(challenge._id)]) : new Set<string>();

  return {
    challenge: serializeChallenge(challenge, submittedSet),
    submission: submission
      ? {
          id: String(submission._id),
          responseText: submission.responseText,
          timeTakenSeconds: submission.timeTakenSeconds,
          submittedAt: submission.submittedAt.toISOString(),
        }
      : null,
    evaluation: evaluation
      ? {
          correctness: evaluation.correctness,
          technicalUnderstanding: evaluation.technicalUnderstanding,
          problemSolving: evaluation.problemSolving,
          responseQuality: evaluation.responseQuality,
          communication: evaluation.communication,
          overallScore: evaluation.overallScore,
          feedback: evaluation.feedback,
          strengths: evaluation.strengths,
          improvements: evaluation.improvements,
          xpAwarded: evaluation.xpAwarded,
          xpBreakdown: evaluation.xpBreakdown,
          evaluatedByProvider: evaluation.evaluatedByProvider,
          evaluatedAt: evaluation.evaluatedAt.toISOString(),
        }
      : null,
  };
}

export async function submitChallengeSolution(params: {
  userId: string;
  challengeId: string;
  responseText: string;
  timeTakenSeconds: number;
}) {
  const challenge = await Challenge.findById(params.challengeId).select("+expectedKeyPoints");
  if (!challenge || !challenge.isActive) {
    throw ApiError.notFound("Challenge not found.", "CHALLENGE_NOT_FOUND");
  }

  if (challenge.deadlineAt.getTime() <= Date.now()) {
    throw ApiError.badRequest("This challenge deadline has passed.", undefined, "CHALLENGE_EXPIRED");
  }

  // Explicit duplicate submission guard (backed by unique DB index)
  const existingSub = await ChallengeSubmission.findOne({
    challengeId: challenge._id,
    userId: params.userId,
  });
  if (existingSub) {
    throw ApiError.conflict(
      "You have already submitted a solution for this challenge.",
      "DUPLICATE_SUBMISSION"
    );
  }

  // Real AI evaluation BEFORE creating submission so AI failures don't lock the user out!
  const evalResult = await evaluateChallengeSubmissionWithAI({
    category: challenge.category,
    difficulty: challenge.difficulty,
    title: challenge.title,
    promptText: challenge.promptText,
    expectedKeyPoints: challenge.expectedKeyPoints,
    responseText: params.responseText,
  });

  const submission = await ChallengeSubmission.create({
    challengeId: challenge._id,
    userId: params.userId,
    responseText: params.responseText,
    timeTakenSeconds: params.timeTakenSeconds,
    status: "evaluated",
    submittedAt: new Date(),
  });

  const streak = await getOrCreateStreak(params.userId);
  const todayKey = getDayKey();
  const nextStreakValue = computeUpdatedStreak(streak.lastActiveDay, streak.currentStreak, todayKey);

  const { xpAwarded, xpBreakdown } = calculateChallengeXp({
    baseXp: challenge.baseXp,
    difficulty: challenge.difficulty,
    overallScore: evalResult.overallScore,
    streakAfterCompletion: nextStreakValue,
  });

  const evaluation = await ChallengeEvaluation.create({
    submissionId: submission._id,
    challengeId: challenge._id,
    userId: params.userId,
    correctness: evalResult.correctness,
    technicalUnderstanding: evalResult.technicalUnderstanding,
    problemSolving: evalResult.problemSolving,
    responseQuality: evalResult.responseQuality,
    communication: evalResult.communication,
    overallScore: evalResult.overallScore,
    feedback: evalResult.feedback,
    strengths: evalResult.strengths,
    improvements: evalResult.improvements,
    xpAwarded,
    xpBreakdown,
    evaluatedByProvider: evalResult.provider,
    evaluatedAt: new Date(),
  });

  // Update challenge participant count
  challenge.participantCount += 1;
  await challenge.save();

  // Update user streak & aggregate XP
  const weekKey = getIsoWeekKey();
  const monthKey = getMonthKey();
  streak.currentStreak = nextStreakValue;
  streak.longestStreak = Math.max(streak.longestStreak, nextStreakValue);
  streak.lastActiveDay = todayKey;
  if (streak.weeklyPeriodKey !== weekKey) {
    streak.weeklyPeriodKey = weekKey;
    streak.weeklyCompletedCount = 1;
  } else {
    streak.weeklyCompletedCount += 1;
  }
  streak.totalChallengesCompleted += 1;
  streak.totalScoreSum += evalResult.overallScore;
  streak.averageScore = Math.round(streak.totalScoreSum / streak.totalChallengesCompleted);
  streak.totalXp += xpAwarded;
  streak.level = getLevelForXp(streak.totalXp);

  // Check achievements & award any badge bonus XP
  const { newlyUnlocked, bonusXp } = await checkAndUnlockAchievements({
    userId: new mongoose.Types.ObjectId(params.userId),
    category: challenge.category,
    overallScore: evalResult.overallScore,
    streak,
  });

  const totalXpDelta = xpAwarded + bonusXp;
  if (bonusXp > 0) {
    streak.totalXp += bonusXp;
    streak.level = getLevelForXp(streak.totalXp);
  }
  await streak.save();

  // Update ALL 4 leaderboard scopes with real persisted data
  const userObjId = new mongoose.Types.ObjectId(params.userId);
  await Promise.all([
    upsertLeaderboardBucket({
      userId: userObjId,
      scope: "global",
      periodKey: "all",
      category: "all",
      xpDelta: totalXpDelta,
      score: evalResult.overallScore,
      currentStreak: getEffectiveCurrentStreak(streak.lastActiveDay, streak.currentStreak),
      level: streak.level,
    }),
    upsertLeaderboardBucket({
      userId: userObjId,
      scope: "weekly",
      periodKey: weekKey,
      category: "all",
      xpDelta: totalXpDelta,
      score: evalResult.overallScore,
      currentStreak: getEffectiveCurrentStreak(streak.lastActiveDay, streak.currentStreak),
      level: streak.level,
    }),
    upsertLeaderboardBucket({
      userId: userObjId,
      scope: "monthly",
      periodKey: monthKey,
      category: "all",
      xpDelta: totalXpDelta,
      score: evalResult.overallScore,
      currentStreak: getEffectiveCurrentStreak(streak.lastActiveDay, streak.currentStreak),
      level: streak.level,
    }),
    upsertLeaderboardBucket({
      userId: userObjId,
      scope: "category",
      periodKey: "all",
      category: challenge.category,
      xpDelta: totalXpDelta,
      score: evalResult.overallScore,
      currentStreak: getEffectiveCurrentStreak(streak.lastActiveDay, streak.currentStreak),
      level: streak.level,
    }),
  ]);

  // Snapshot ranking history across global/weekly/monthly
  const [globalRank, weeklyRank, monthlyRank] = await Promise.all([
    computeUserRank(params.userId, "global", "all"),
    computeUserRank(params.userId, "weekly", weekKey),
    computeUserRank(params.userId, "monthly", monthKey),
  ]);

  const historyDocs = [];
  if (globalRank) {
    historyDocs.push({
      userId: userObjId,
      scope: "global",
      periodKey: "all",
      rank: globalRank,
      totalXp: streak.totalXp,
      averageScore: streak.averageScore,
      challengesCompleted: streak.totalChallengesCompleted,
    });
  }
  if (weeklyRank) {
    historyDocs.push({
      userId: userObjId,
      scope: "weekly",
      periodKey: weekKey,
      rank: weeklyRank,
      totalXp: totalXpDelta,
      averageScore: evalResult.overallScore,
      challengesCompleted: streak.weeklyCompletedCount,
    });
  }
  if (monthlyRank) {
    historyDocs.push({
      userId: userObjId,
      scope: "monthly",
      periodKey: monthKey,
      rank: monthlyRank,
      totalXp: totalXpDelta,
      averageScore: evalResult.overallScore,
      challengesCompleted: streak.totalChallengesCompleted,
    });
  }
  if (historyDocs.length > 0) {
    await RankingHistory.insertMany(historyDocs);
  }

  return {
    submission: {
      id: String(submission._id),
      submittedAt: submission.submittedAt.toISOString(),
    },
    evaluation: {
      correctness: evaluation.correctness,
      technicalUnderstanding: evaluation.technicalUnderstanding,
      problemSolving: evaluation.problemSolving,
      responseQuality: evaluation.responseQuality,
      communication: evaluation.communication,
      overallScore: evaluation.overallScore,
      feedback: evaluation.feedback,
      strengths: evaluation.strengths,
      improvements: evaluation.improvements,
      xpAwarded,
      bonusXp,
      xpBreakdown,
      evaluatedByProvider: evaluation.evaluatedByProvider,
    },
    newlyUnlocked,
    stats: {
      totalXp: streak.totalXp,
      level: streak.level,
      currentStreak: getEffectiveCurrentStreak(streak.lastActiveDay, streak.currentStreak),
      weeklyCompletedCount: streak.weeklyCompletedCount,
      weeklyGoal: streak.weeklyGoal,
      globalRank,
    },
  };
}

export async function getLeaderboard(params: {
  scope: LeaderboardScope;
  category: string;
  page: number;
  limit: number;
}) {
  const safePage = Math.max(1, params.page);
  const safeLimit = Math.min(50, Math.max(1, params.limit));
  const skip = (safePage - 1) * safeLimit;

  const periodKey =
    params.scope === "weekly"
      ? getIsoWeekKey()
      : params.scope === "monthly"
        ? getMonthKey()
        : "all";
  const category = params.scope === "category" ? params.category : "all";

  const filter = { scope: params.scope, periodKey, category };

  const [entries, total] = await Promise.all([
    LeaderboardEntry.find(filter)
      .sort({ totalXp: -1, averageScore: -1, challengesCompleted: -1, currentStreak: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate<{ userId: Pick<IUser, "_id" | "fullName"> | null }>(
        "userId",
        "fullName"
      )
      .lean(),
    LeaderboardEntry.countDocuments(filter),
  ]);

  return {
    items: entries
      .filter((e) => e.userId)
      .map((e, idx) => ({
        rank: skip + idx + 1,
        userId: String(e.userId!._id),
        username: e.userId!.fullName,
        totalXp: e.totalXp,
        level: e.level,
        challengesCompleted: e.challengesCompleted,
        averageScore: e.averageScore,
        currentStreak: e.currentStreak,
      })),
    meta: {
      scope: params.scope,
      periodKey,
      category,
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function getUserAchievements(userId: string) {
  const [catalog, unlocked] = await Promise.all([
    Achievement.find().sort({ rarity: 1, name: 1 }).lean(),
    UserAchievement.find({ userId }).lean(),
  ]);

  const unlockedMap = new Map(unlocked.map((u) => [u.achievementKey, u.unlockedAt.toISOString()]));

  return catalog.map((a) => ({
    id: String(a._id),
    key: a.key,
    name: a.name,
    description: a.description,
    icon: a.icon,
    rarity: a.rarity,
    criteriaLabel: a.criteriaLabel,
    xpReward: a.xpReward,
    unlocked: unlockedMap.has(a.key),
    unlockedAt: unlockedMap.get(a.key) ?? null,
  }));
}

export async function getUserArenaStats(userId: string) {
  const streak = await getOrCreateStreak(userId);
  const [categoryEntries, rankingHistory, globalRank, submissions] = await Promise.all([
    LeaderboardEntry.find({ userId, scope: "category", periodKey: "all" }).lean(),
    RankingHistory.find({ userId, scope: "global" }).sort({ recordedAt: -1 }).limit(20).lean(),
    computeUserRank(userId, "global", "all"),
    ChallengeSubmission.find({ userId })
      .sort({ submittedAt: -1 })
      .limit(30)
      .populate<{
        challengeId: Pick<
          IChallenge,
          "_id" | "title" | "category" | "cadence" | "difficulty"
        > | null;
      }>("challengeId", "title category cadence difficulty")
      .lean(),
  ]);

  const evalDocs =
    submissions.length > 0
      ? await ChallengeEvaluation.find({
          submissionId: { $in: submissions.map((s) => s._id) },
        })
          .select("submissionId overallScore xpAwarded")
          .lean()
      : [];
  const evalBySubId = new Map(evalDocs.map((e) => [String(e.submissionId), e]));

  return {
    summary: {
      totalXp: streak.totalXp,
      level: streak.level,
      nextLevelXp: getXpForNextLevel(streak.level),
      currentStreak: getEffectiveCurrentStreak(streak.lastActiveDay, streak.currentStreak),
      longestStreak: streak.longestStreak,
      weeklyCompletedCount: streak.weeklyCompletedCount,
      weeklyGoal: streak.weeklyGoal,
      totalChallengesCompleted: streak.totalChallengesCompleted,
      averageScore: streak.averageScore,
      globalRank,
    },
    categoryBreakdown: categoryEntries.map((e) => ({
      category: e.category,
      label: CHALLENGE_CATEGORY_LABELS[e.category as ChallengeCategory] ?? e.category,
      challengesCompleted: e.challengesCompleted,
      averageScore: e.averageScore,
      totalXp: e.totalXp,
    })),
    rankingHistory: rankingHistory.slice().reverse().map((r) => ({
      rank: r.rank,
      totalXp: r.totalXp,
      averageScore: r.averageScore,
      challengesCompleted: r.challengesCompleted,
      recordedAt: r.recordedAt.toISOString(),
    })),
    challengeHistory: submissions
      .filter((s) => s.challengeId)
      .map((s) => {
        const ev = evalBySubId.get(String(s._id));
        const ch = s.challengeId!;
        return {
          submissionId: String(s._id),
          challengeId: String(ch._id),
          title: ch.title,
          category: ch.category,
          categoryLabel: CHALLENGE_CATEGORY_LABELS[ch.category] ?? ch.category,
          cadence: ch.cadence,
          difficulty: ch.difficulty,
          overallScore: ev?.overallScore ?? null,
          xpAwarded: ev?.xpAwarded ?? 0,
          submittedAt: s.submittedAt.toISOString(),
        };
      }),
  };
}
