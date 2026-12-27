"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Plus,
  Sparkles,
  Target,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { PermissionGate } from "@/components/auth/permission-gate";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  AppButton,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatTimestamp } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import {
  fetchArenaOverview,
  fetchChallengesList,
  generateChallenge,
} from "@/services/arena.service";
import {
  getRankTier,
  type ArenaOverviewPayload,
  type ChallengeCadence,
  type ChallengeCategory,
  type ChallengeItem,
} from "@/types/arena";
import type { InterviewDifficulty } from "@/types/interview";

function diffVariant(diff: InterviewDifficulty): "success" | "accent" | "destructive" {
  if (diff === "beginner") return "success";
  if (diff === "intermediate") return "accent";
  return "destructive";
}

function ChallengeCard({ challenge }: { challenge: ChallengeItem }) {
  return (
    <Link href={`/challenges/${challenge.id}`} className="block h-full">
      <DashboardCard className="h-full transition-all hover:shadow-elevated hover:border-primary/40">
        <div className="flex h-full flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline" className="capitalize text-[10px]">
                  {challenge.cadence}
                </Badge>
                <Badge variant="secondary" className="text-[10px]">
                  {challenge.categoryLabel}
                </Badge>
                <Badge variant={diffVariant(challenge.difficulty)} className="capitalize text-[10px]">
                  {challenge.difficulty}
                </Badge>
              </div>
              {challenge.hasSubmitted ? (
                <Badge variant="success" className="text-[10px]">
                  <CheckCircle2 className="h-3 w-3" />
                  Completed
                </Badge>
              ) : null}
            </div>

            <div className="space-y-1">
              <h3 className="font-display text-base font-semibold text-foreground">
                {challenge.title}
              </h3>
              <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                {challenge.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-[11px] text-muted-foreground font-mono">
            <span className="inline-flex items-center gap-1 text-primary font-semibold">
              <Zap className="h-3.5 w-3.5" />
              {challenge.baseXp} base XP
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3" />
              {challenge.participantCount}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {challenge.isExpired ? "Ended" : formatTimestamp(challenge.deadlineAt)}
            </span>
          </div>
        </div>
      </DashboardCard>
    </Link>
  );
}

function ArenaContent() {
  const router = useRouter();
  const [overview, setOverview] = React.useState<ArenaOverviewPayload | null>(null);
  const [challenges, setChallenges] = React.useState<ChallengeItem[]>([]);
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");
  const [cadenceFilter, setCadenceFilter] = React.useState<string>("all");
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Generate dialog
  const [genOpen, setGenOpen] = React.useState(false);
  const [genCategory, setGenCategory] = React.useState<ChallengeCategory>("dsa");
  const [genCadence, setGenCadence] = React.useState<ChallengeCadence>("daily");
  const [genDifficulty, setGenDifficulty] = React.useState<InterviewDifficulty>("intermediate");
  const [isGenerating, setIsGenerating] = React.useState(false);

  const loadAll = React.useCallback(async (cat: string, cad: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const [ov, list] = await Promise.all([
        fetchArenaOverview(),
        fetchChallengesList({ category: cat, cadence: cad, limit: 12 }),
      ]);
      setOverview(ov);
      setChallenges(list.items);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load Challenge Arena.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll(categoryFilter, cadenceFilter);
  }, [categoryFilter, cadenceFilter, loadAll]);

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const created = await generateChallenge({
        category: genCategory,
        cadence: genCadence,
        difficulty: genDifficulty,
      });
      toast.success("AI challenge generated!");
      setGenOpen(false);
      router.push(`/challenges/${created.id}`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to generate challenge.");
    } finally {
      setIsGenerating(false);
    }
  };

  const stats = overview?.stats;
  const weeklyPct = stats
    ? Math.min(100, Math.round((stats.weeklyCompletedCount / Math.max(1, stats.weeklyGoal)) * 100))
    : 0;

  return (
    <PageContainer size="wide" className="space-y-8 py-10">
      <PageHeader
        eyebrow="Peer Challenge Arena"
        title="Competitive Prep Arena"
        description="Complete AI-generated daily and weekly challenges, earn XP, unlock achievement badges, keep your streak alive, and climb real peer leaderboards."
        badge={
          overview?.ai ? (
            <Badge variant={overview.ai.configured ? "success" : "warning"}>
              <Sparkles className="h-3 w-3" />
              {overview.ai.configured
                ? `${overview.ai.provider === "groq" ? "Groq" : "Gemini"} Ready`
                : "AI Key Missing"}
            </Badge>
          ) : null
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/challenges/leaderboard">
                <Trophy className="h-4 w-4" />
                Leaderboard
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/challenges/achievements">
                <Award className="h-4 w-4" />
                Achievements
              </Link>
            </Button>
            <PermissionGate permission="challenge:manage">
              <Dialog open={genOpen} onOpenChange={setGenOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" disabled={overview !== null && !overview.ai.configured}>
                    <Plus className="h-4 w-4" />
                    Generate Challenge
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Generate AI Challenge</DialogTitle>
                    <DialogDescription>
                      Creates a fresh, non-duplicate challenge stored in MongoDB Atlas for peers to attempt.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-2">
                    <div className="space-y-2">
                      <Label>Category</Label>
                      <Select value={genCategory} onValueChange={(v) => setGenCategory(v as ChallengeCategory)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="hr">HR</SelectItem>
                          <SelectItem value="technical">Technical</SelectItem>
                          <SelectItem value="aptitude">Aptitude</SelectItem>
                          <SelectItem value="domain_specific">Domain-Specific</SelectItem>
                          <SelectItem value="dsa">DSA</SelectItem>
                          <SelectItem value="communication">Communication Skills</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Cadence</Label>
                        <Select value={genCadence} onValueChange={(v) => setGenCadence(v as ChallengeCadence)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="daily">Daily (60 base XP)</SelectItem>
                            <SelectItem value="weekly">Weekly (120 base XP)</SelectItem>
                            <SelectItem value="custom">Custom (80 base XP)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Difficulty</Label>
                        <Select value={genDifficulty} onValueChange={(v) => setGenDifficulty(v as InterviewDifficulty)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="beginner">Beginner (1.0×)</SelectItem>
                            <SelectItem value="intermediate">Intermediate (1.4×)</SelectItem>
                            <SelectItem value="advanced">Advanced (1.8×)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setGenOpen(false)}>Cancel</Button>
                    <AppButton loading={isGenerating} loadingText="Generating..." onClick={() => void handleGenerate()}>
                      Generate
                    </AppButton>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </PermissionGate>
          </div>
        }
      />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Error loading arena</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {stats ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label={`Level ${stats.level} · ${getRankTier(stats.level).name}`}
            value={`${stats.totalXp} XP`}
            tone="primary"
            icon={<Zap className="h-4 w-4" />}
            description={`Next level at ${stats.nextLevelXp} XP · Avg ${stats.averageScore}/100`}
          />
          <StatCard
            label="Daily Streak"
            value={`${stats.currentStreak} day${stats.currentStreak === 1 ? "" : "s"}`}
            tone={stats.currentStreak >= 3 ? "warning" : "default"}
            icon={<Flame className="h-4 w-4" />}
            description={`Longest: ${stats.longestStreak} days`}
          />
          <StatCard
            label="Weekly Goal"
            value={`${stats.weeklyCompletedCount} / ${stats.weeklyGoal}`}
            tone={weeklyPct >= 100 ? "success" : "primary"}
            icon={<Target className="h-4 w-4" />}
            description={`${weeklyPct}% reached this week`}
          />
          <StatCard
            label="Global Rank"
            value={stats.globalRank ? `#${stats.globalRank}` : "Unranked"}
            tone={stats.globalRank === 1 ? "success" : "default"}
            icon={<Trophy className="h-4 w-4" />}
            description={`${stats.unlockedBadgesCount ?? 0}/${stats.totalBadgesCount ?? 8} badges unlocked`}
          />
        </div>
      ) : (
        <LoadingState variant="cards" count={4} />
      )}

      {stats ? <Progress value={weeklyPct} className="h-1.5" /> : null}

      {/* Daily & Weekly Featured */}
      {overview && (overview.dailyChallenges.length > 0 || overview.weeklyChallenges.length > 0) ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-3">
            <SectionHeader title="Daily Challenges" description="Fresh quick challenges resetting daily (60 base XP)." />
            {overview.dailyChallenges.length > 0 ? (
              <div className="grid gap-3">
                {overview.dailyChallenges.slice(0, 2).map((c) => (
                  <ChallengeCard key={c.id} challenge={c} />
                ))}
              </div>
            ) : (
              <EmptyState title="No active daily challenge" description="Click Generate Challenge to create today's AI prompt." />
            )}
          </section>

          <section className="space-y-3">
            <SectionHeader title="Weekly Challenges" description="Higher-XP deeper scenarios (120 base XP)." />
            {overview.weeklyChallenges.length > 0 ? (
              <div className="grid gap-3">
                {overview.weeklyChallenges.slice(0, 2).map((c) => (
                  <ChallengeCard key={c.id} challenge={c} />
                ))}
              </div>
            ) : (
              <EmptyState title="No active weekly challenge" description="Generate a weekly challenge to start competing." />
            )}
          </section>
        </div>
      ) : null}

      {/* Browse All by Category & Cadence */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SectionHeader title="Browse Challenges" description="Filter across all 6 challenge categories." />
          <Select value={cadenceFilter} onValueChange={setCadenceFilter}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All cadences</SelectItem>
              <SelectItem value="daily">Daily</SelectItem>
              <SelectItem value="weekly">Weekly</SelectItem>
              <SelectItem value="custom">Custom</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Tabs value={categoryFilter} onValueChange={setCategoryFilter}>
          <TabsList className="w-fit flex flex-wrap h-auto">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="hr">HR</TabsTrigger>
            <TabsTrigger value="technical">Technical</TabsTrigger>
            <TabsTrigger value="aptitude">Aptitude</TabsTrigger>
            <TabsTrigger value="domain_specific">Domain-Specific</TabsTrigger>
            <TabsTrigger value="dsa">DSA</TabsTrigger>
            <TabsTrigger value="communication">Communication</TabsTrigger>
          </TabsList>
        </Tabs>

        {isLoading ? (
          <LoadingState variant="cards" count={6} />
        ) : challenges.length === 0 ? (
          <EmptyState
            icon={<Trophy className="h-5 w-5" />}
            title="No challenges in this filter yet"
            description="Generate an AI challenge in any category to start earning XP and competing with peers."
            action={
              <PermissionGate permission="challenge:manage">
                <Button onClick={() => setGenOpen(true)} disabled={overview !== null && !overview.ai.configured}>
                  <Plus className="h-4 w-4" />
                  Generate First Challenge
                </Button>
              </PermissionGate>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {challenges.map((c) => (
              <ChallengeCard key={c.id} challenge={c} />
            ))}
          </div>
        )}
      </section>
    </PageContainer>
  );
}

export default function ChallengesPage() {
  return (
    <ProtectedRoute requiredPermissions={["challenge:participate"]}>
      <ArenaContent />
    </ProtectedRoute>
  );
}
