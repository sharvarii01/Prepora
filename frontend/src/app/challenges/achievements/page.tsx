"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Award,
  CalendarCheck,
  CheckCircle2,
  Cpu,
  Flag,
  Flame,
  Lock,
  MessageCircle,
  Puzzle,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  DashboardCard,
  EmptyState,
  LoadingState,
  PageContainer,
  PageHeader,
  SectionHeader,
  StatCard,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltipCard,
  type ChartConfig,
} from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip as UiTooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn, formatTimestamp } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import { fetchAchievements, fetchMyArenaStats } from "@/services/arena.service";
import type { AchievementItem, UserArenaStatsPayload } from "@/types/arena";

const CATEGORY_CHART_CONFIG: ChartConfig = {
  averageScore: { label: "Avg Score", color: "hsl(var(--primary))" },
  totalXp: { label: "Total XP", color: "hsl(var(--success))" },
};

const RANKING_CHART_CONFIG: ChartConfig = {
  totalXp: { label: "Total XP", color: "hsl(var(--primary))" },
  rank: { label: "Global Rank", color: "hsl(var(--warning))" },
};

function BadgeIcon({ name, className }: { name: string; className?: string }) {
  switch (name) {
    case "flag":
      return <Flag className={className} />;
    case "flame":
      return <Flame className={className} />;
    case "calendar-check":
      return <CalendarCheck className={className} />;
    case "cpu":
      return <Cpu className={className} />;
    case "puzzle":
      return <Puzzle className={className} />;
    case "message-circle":
      return <MessageCircle className={className} />;
    case "trophy":
      return <Trophy className={className} />;
    case "sparkles":
      return <Sparkles className={className} />;
    default:
      return <Award className={className} />;
  }
}

function rarityVariant(rarity: AchievementItem["rarity"]): "secondary" | "accent" | "warning" {
  if (rarity === "epic") return "warning";
  if (rarity === "rare") return "accent";
  return "secondary";
}

function AchievementsContent() {
  const [achievements, setAchievements] = React.useState<AchievementItem[]>([]);
  const [statsData, setStatsData] = React.useState<UserArenaStatsPayload | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    Promise.all([fetchAchievements(), fetchMyArenaStats()])
      .then(([badgeList, myStats]) => {
        setAchievements(badgeList);
        setStatsData(myStats);
      })
      .catch((err) =>
        setError(
          err instanceof ApiClientError ? err.message : "Failed to load achievements & statistics."
        )
      )
      .finally(() => setIsLoading(false));
  }, []);

  const summary = statsData?.summary;
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const weeklyPct = summary
    ? Math.min(100, Math.round((summary.weeklyCompletedCount / Math.max(1, summary.weeklyGoal)) * 100))
    : 0;

  const rankingChartData = React.useMemo(() => {
    return (statsData?.rankingHistory ?? []).map((pt) => ({
      date: new Date(pt.recordedAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      rank: pt.rank,
      totalXp: pt.totalXp,
      averageScore: pt.averageScore,
    }));
  }, [statsData?.rankingHistory]);

  return (
    <TooltipProvider>
      <PageContainer size="wide" className="space-y-8 py-10">
        <PageHeader
          eyebrow="Peer Challenge Arena"
          title="Achievements & Arena Statistics"
          description="Track your unlocked badges, weekly consistency goal, category mastery, and historical XP & rank trajectory."
          badge={
            achievements.length > 0 ? (
              <Badge variant="accent">
                <Award className="h-3 w-3" />
                {unlockedCount} / {achievements.length} Unlocked
              </Badge>
            ) : null
          }
          actions={
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/challenges">
                  <ArrowLeft className="h-4 w-4" />
                  Back to Arena
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/challenges/leaderboard">
                  <Trophy className="h-4 w-4" />
                  Leaderboard
                </Link>
              </Button>
            </div>
          }
        />

        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Unable to load achievements</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {isLoading ? (
          <div className="space-y-6">
            <LoadingState variant="cards" count={4} />
            <LoadingState variant="cards" count={4} />
          </div>
        ) : summary ? (
          <>
            {/* Summary Stats */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label={`Level ${summary.level}`}
                value={`${summary.totalXp.toLocaleString()} XP`}
                tone="primary"
                icon={<Zap className="h-4 w-4" />}
                description={`Next level at ${summary.nextLevelXp.toLocaleString()} XP`}
              />
              <StatCard
                label="Challenges Completed"
                value={summary.totalChallengesCompleted}
                tone="success"
                icon={<CheckCircle2 className="h-4 w-4" />}
                description={`Average score: ${summary.averageScore}/100`}
              />
              <StatCard
                label="Daily Streak"
                value={`${summary.currentStreak} day${summary.currentStreak === 1 ? "" : "s"}`}
                tone={summary.currentStreak >= 3 ? "warning" : "default"}
                icon={<Flame className="h-4 w-4" />}
                description={`Best streak: ${summary.longestStreak} days`}
              />
              <StatCard
                label="Global Rank"
                value={summary.globalRank ? `#${summary.globalRank}` : "Unranked"}
                icon={<Trophy className="h-4 w-4" />}
                description={`Weekly goal: ${summary.weeklyCompletedCount}/${summary.weeklyGoal}`}
              />
            </div>

            <DashboardCard
              title="Weekly Challenge Goal"
              description="Complete 5 challenges within the current UTC week to unlock the Week Warrior badge."
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Target className="h-3.5 w-3.5 text-primary" />
                    {summary.weeklyCompletedCount} of {summary.weeklyGoal} completed
                  </span>
                  <span className="font-semibold text-foreground">{weeklyPct}%</span>
                </div>
                <Progress value={weeklyPct} className="h-2" />
              </div>
            </DashboardCard>

            {/* Achievement Badges Grid */}
            <section className="space-y-4">
              <SectionHeader
                title="Badge Collection"
                description="Badges unlock automatically upon server-validated challenge evaluations and milestones."
              />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {achievements.map((badge, index) => (
                  <motion.div
                    key={badge.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(index * 0.04, 0.28) }}
                  >
                    <UiTooltip>
                      <TooltipTrigger asChild>
                        <div>
                          <DashboardCard
                            className={cn(
                              "h-full transition-colors",
                              badge.unlocked
                                ? "border-primary/40 bg-primary/[0.03]"
                                : "opacity-65"
                            )}
                          >
                            <div className="space-y-3">
                              <div className="flex items-start justify-between gap-2">
                                <div
                                  className={cn(
                                    "flex h-10 w-10 items-center justify-center rounded-xl",
                                    badge.unlocked
                                      ? "bg-primary/15 text-primary"
                                      : "bg-muted text-muted-foreground"
                                  )}
                                >
                                  {badge.unlocked ? (
                                    <BadgeIcon name={badge.icon} className="h-5 w-5" />
                                  ) : (
                                    <Lock className="h-4 w-4" />
                                  )}
                                </div>
                                <Badge variant={rarityVariant(badge.rarity)} className="capitalize text-[10px]">
                                  {badge.rarity}
                                </Badge>
                              </div>

                              <div className="space-y-1">
                                <h3 className="font-display text-sm font-semibold text-foreground">
                                  {badge.name}
                                </h3>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                  {badge.description}
                                </p>
                              </div>

                              <div className="flex items-center justify-between border-t border-border pt-2.5 text-[11px] font-mono">
                                <span className="text-primary font-semibold">
                                  +{badge.xpReward} XP
                                </span>
                                <span
                                  className={cn(
                                    badge.unlocked ? "text-success" : "text-muted-foreground"
                                  )}
                                >
                                  {badge.unlocked ? "Unlocked" : badge.criteriaLabel}
                                </span>
                              </div>
                            </div>
                          </DashboardCard>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        {badge.unlocked && badge.unlockedAt
                          ? `Unlocked on ${formatTimestamp(badge.unlockedAt)}`
                          : `Requirement: ${badge.criteriaLabel}`}
                      </TooltipContent>
                    </UiTooltip>
                  </motion.div>
                ))}
              </div>
            </section>

            {/* Charts */}
            <div className="grid gap-6 lg:grid-cols-2">
              <DashboardCard
                title="Category Performance"
                description="Average evaluation score (0–100) across categories you have attempted."
              >
                {statsData.categoryBreakdown.length === 0 ? (
                  <EmptyState
                    title="No category data yet"
                    description="Submit your first challenge to populate your category score breakdown."
                  />
                ) : (
                  <ChartContainer config={CATEGORY_CHART_CONFIG} className="h-72">
                    <BarChart
                      data={statsData.categoryBreakdown}
                      margin={{ top: 10, right: 12, left: -12, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11 }}
                        interval={0}
                        angle={-15}
                        textAnchor="end"
                        height={48}
                      />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <Tooltip content={<ChartTooltipCard valueSuffix="/100" />} />
                      <Bar
                        dataKey="averageScore"
                        name="Avg Score"
                        fill="var(--color-averageScore)"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ChartContainer>
                )}
              </DashboardCard>

              <DashboardCard
                title="Ranking & XP Trajectory"
                description="Historical snapshots recorded after each evaluated challenge submission."
              >
                {rankingChartData.length === 0 ? (
                  <EmptyState
                    title="No ranking history yet"
                    description="Each completed challenge logs a real ranking snapshot for progress tracking."
                  />
                ) : (
                  <ChartContainer config={RANKING_CHART_CONFIG} className="h-72">
                    <LineChart
                      data={rankingChartData}
                      margin={{ top: 10, right: 16, left: -12, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis yAxisId="xp" tick={{ fontSize: 11 }} />
                      <YAxis
                        yAxisId="rank"
                        orientation="right"
                        reversed
                        allowDecimals={false}
                        domain={[1, "auto"]}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip content={<ChartTooltipCard />} />
                      <Line
                        yAxisId="xp"
                        type="monotone"
                        dataKey="totalXp"
                        name="Total XP"
                        stroke="var(--color-totalXp)"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                      <Line
                        yAxisId="rank"
                        type="monotone"
                        dataKey="rank"
                        name="Global Rank"
                        stroke="var(--color-rank)"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ChartContainer>
                )}
              </DashboardCard>
            </div>

            {/* Completed Challenge History (Task 4E) */}
            <DashboardCard
              title="Completed Challenge History"
              description="Your recent evaluated Peer Challenge Arena submissions with scores and earned XP."
              contentClassName="p-0"
            >
              {(statsData.challengeHistory ?? []).length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<Trophy className="h-5 w-5" />}
                    title="No completed challenges yet"
                    description="Complete daily or weekly challenges in the Arena to build your performance history."
                    action={
                      <Button asChild size="sm">
                        <Link href="/challenges">Browse Challenges</Link>
                      </Button>
                    }
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Challenge</TableHead>
                      <TableHead className="hidden sm:table-cell">Category</TableHead>
                      <TableHead className="hidden md:table-cell">Difficulty</TableHead>
                      <TableHead className="text-right">Score</TableHead>
                      <TableHead className="text-right">XP</TableHead>
                      <TableHead className="hidden lg:table-cell text-right">Submitted</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(statsData.challengeHistory ?? []).map((item) => (
                      <TableRow key={item.submissionId}>
                        <TableCell>
                          <Link
                            href={`/challenges/${item.challengeId}`}
                            className="font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {item.title}
                          </Link>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <Badge variant="secondary" className="text-[11px]">
                            {item.categoryLabel}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <Badge variant="outline" className="capitalize text-[11px]">
                            {item.difficulty}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {item.overallScore !== null ? `${item.overallScore}/100` : "—"}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold text-primary">
                          +{item.xpAwarded}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-right font-mono text-xs text-muted-foreground">
                          {formatTimestamp(item.submittedAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </DashboardCard>
          </>
        ) : null}
      </PageContainer>
    </TooltipProvider>
  );
}

export default function ChallengesAchievementsPage() {
  return (
    <ProtectedRoute requiredPermissions={["challenge:participate"]}>
      <AchievementsContent />
    </ProtectedRoute>
  );
}
