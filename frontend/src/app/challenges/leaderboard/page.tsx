"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  ChevronLeft,
  ChevronRight,
  Flame,
  Medal,
  RefreshCw,
  Trophy,
  Zap,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  DashboardCard,
  EmptyState,
  LoadingState,
  PageContainer,
  PageHeader,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/context/auth-context";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import { fetchLeaderboard } from "@/services/arena.service";
import {
  getRankTier,
  type ChallengeCategory,
  type LeaderboardRow,
  type LeaderboardScope,
} from "@/types/arena";

const CATEGORY_OPTIONS: Array<{ value: ChallengeCategory; label: string }> = [
  { value: "dsa", label: "DSA" },
  { value: "technical", label: "Technical" },
  { value: "aptitude", label: "Aptitude" },
  { value: "domain_specific", label: "Domain-Specific" },
  { value: "hr", label: "HR" },
  { value: "communication", label: "Communication Skills" },
];

const PAGE_LIMIT = 15;

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="inline-flex items-center gap-1 font-mono font-bold text-warning">
        <Trophy className="h-4 w-4" />
        #1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex items-center gap-1 font-mono font-semibold text-foreground">
        <Medal className="h-4 w-4 text-muted-foreground" />
        #2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex items-center gap-1 font-mono font-semibold text-foreground">
        <Medal className="h-4 w-4 text-warning/80" />
        #3
      </span>
    );
  }
  return <span className="font-mono text-sm text-muted-foreground">#{rank}</span>;
}

function LeaderboardContent() {
  const { user } = useAuth();
  const [scope, setScope] = React.useState<LeaderboardScope>("global");
  const [category, setCategory] = React.useState<ChallengeCategory>("dsa");
  const [page, setPage] = React.useState(1);

  const [rows, setRows] = React.useState<LeaderboardRow[]>([]);
  const [meta, setMeta] = React.useState<{
    scope: LeaderboardScope;
    periodKey: string;
    category: string;
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  } | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadLeaderboard = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchLeaderboard({
        scope,
        category: scope === "category" ? category : undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setRows(res.items);
      setMeta(res.meta);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load leaderboard.");
    } finally {
      setIsLoading(false);
    }
  }, [scope, category, page]);

  React.useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  const handleScopeChange = (nextScope: string) => {
    setScope(nextScope as LeaderboardScope);
    setPage(1);
  };

  const handleCategoryChange = (nextCategory: string) => {
    setCategory(nextCategory as ChallengeCategory);
    setPage(1);
  };

  const totalPages = Math.max(1, meta?.totalPages ?? 1);

  return (
    <PageContainer size="wide" className="space-y-8 py-10">
      <PageHeader
        eyebrow="Peer Challenge Arena"
        title="Global & Category Leaderboards"
        description="Live rankings calculated from verified MongoDB challenge submissions, server-validated scores, XP, and daily streaks."
        badge={
          meta?.periodKey ? (
            <Badge variant="outline" className="font-mono text-[11px]">
              Period: {meta.periodKey}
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
              <Link href="/challenges/achievements">
                <Award className="h-4 w-4" />
                Achievements
              </Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadLeaderboard()}
              disabled={isLoading}
            >
              <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
              Refresh
            </Button>
          </div>
        }
      />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to load rankings</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={scope} onValueChange={handleScopeChange}>
          <TabsList className="w-fit flex flex-wrap h-auto">
            <TabsTrigger value="global">Global</TabsTrigger>
            <TabsTrigger value="weekly">Weekly</TabsTrigger>
            <TabsTrigger value="monthly">Monthly</TabsTrigger>
            <TabsTrigger value="category">Category</TabsTrigger>
          </TabsList>
        </Tabs>

        {scope === "category" ? (
          <Select value={category} onValueChange={handleCategoryChange}>
            <SelectTrigger className="w-full sm:w-52">
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
      </div>

      <DashboardCard
        title={
          scope === "global"
            ? "All-Time Standings"
            : scope === "weekly"
              ? "This Week's Standings"
              : scope === "monthly"
                ? "This Month's Standings"
                : `${CATEGORY_OPTIONS.find((c) => c.value === category)?.label ?? "Category"} Standings`
        }
        description={
          meta
            ? `${meta.total} ranked ${meta.total === 1 ? "participant" : "participants"} based on completed challenges and validated XP.`
            : "Rankings sorted by total XP, average score, and challenges completed."
        }
      >
        {isLoading ? (
          <LoadingState variant="lines" count={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Trophy className="h-5 w-5" />}
            title="No ranked peers yet"
            description="Complete a challenge in this scope to claim the top spot on the live leaderboard."
            action={
              <Button asChild size="sm">
                <Link href="/challenges">Explore Challenges</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-24">Rank</TableHead>
                    <TableHead>Candidate</TableHead>
                    <TableHead className="w-24">Level</TableHead>
                    <TableHead className="text-right">Total XP</TableHead>
                    <TableHead className="text-right">Completed</TableHead>
                    <TableHead className="text-right">Avg Score</TableHead>
                    <TableHead className="text-right">Streak</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => {
                    const isMe = user?.id === row.userId;
                    return (
                      <TableRow
                        key={row.userId}
                        className={cn(isMe && "bg-primary/5 hover:bg-primary/10")}
                      >
                        <TableCell>
                          <RankBadge rank={row.rank} />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback className="text-xs font-semibold">
                                {getInitials(row.username)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-medium text-foreground truncate">
                                {row.username}
                              </span>
                              {isMe ? (
                                <Badge variant="accent" className="text-[10px]">
                                  You
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Badge variant={getRankTier(row.level).variant} className="text-[10px]">
                              {getRankTier(row.level).name}
                            </Badge>
                            <span className="font-mono text-[11px] text-muted-foreground">
                              Lv.{row.level}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold text-primary">
                          <span className="inline-flex items-center justify-end gap-1">
                            <Zap className="h-3.5 w-3.5" />
                            {row.totalXp.toLocaleString()}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {row.challengesCompleted}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {row.averageScore}/100
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          <span
                            className={cn(
                              "inline-flex items-center justify-end gap-1",
                              row.currentStreak >= 3 ? "text-warning font-semibold" : "text-muted-foreground"
                            )}
                          >
                            <Flame className="h-3.5 w-3.5" />
                            {row.currentStreak}d
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {meta && meta.totalPages > 1 ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-2">
                <p className="text-xs text-muted-foreground font-mono">
                  Page {meta.page} of {totalPages} · {meta.total} total entries
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1 || isLoading}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages || isLoading}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </DashboardCard>
    </PageContainer>
  );
}

export default function ChallengesLeaderboardPage() {
  return (
    <ProtectedRoute requiredPermissions={["leaderboard:read"]}>
      <LeaderboardContent />
    </ProtectedRoute>
  );
}
