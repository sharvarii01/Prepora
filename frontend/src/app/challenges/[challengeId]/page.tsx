"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Send,
  Trophy,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  AppButton,
  DashboardCard,
  LoadingState,
  PageContainer,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { formatTimestamp } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import { fetchChallengeDetail, submitChallengeSolution } from "@/services/arena.service";
import type {
  ChallengeEvaluationData,
  ChallengeItem,
  UnlockedBadgeNotice,
} from "@/types/arena";

function ChallengeWorkspaceContent() {
  const params = useParams<{ challengeId: string }>();
  const challengeId = params.challengeId;

  const [challenge, setChallenge] = React.useState<ChallengeItem | null>(null);
  const [responseText, setResponseText] = React.useState("");
  const [submittedText, setSubmittedText] = React.useState<string | null>(null);
  const [evaluation, setEvaluation] = React.useState<ChallengeEvaluationData | null>(null);
  const [newBadges, setNewBadges] = React.useState<UnlockedBadgeNotice[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const startRef = React.useRef<number>(Date.now());

  React.useEffect(() => {
    fetchChallengeDetail(challengeId)
      .then((res) => {
        setChallenge(res.challenge);
        if (res.submission) setSubmittedText(res.submission.responseText);
        if (res.evaluation) setEvaluation(res.evaluation);
        startRef.current = Date.now();
      })
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : "Failed to load challenge.")
      )
      .finally(() => setIsLoading(false));
  }, [challengeId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    if (responseText.trim().length < 15) {
      toast.error("Please provide at least 15 characters for a fair AI evaluation.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    const timeTakenSeconds = Math.max(1, Math.floor((Date.now() - startRef.current) / 1000));
    try {
      const res = await submitChallengeSolution(challenge.id, {
        responseText: responseText.trim(),
        timeTakenSeconds,
      });
      setSubmittedText(responseText.trim());
      setEvaluation(res.evaluation);
      setNewBadges(res.newlyUnlocked);
      setChallenge((prev) =>
        prev
          ? { ...prev, hasSubmitted: true, participantCount: prev.participantCount + 1 }
          : prev
      );
      toast.success(`Evaluated! +${res.evaluation.xpAwarded} XP awarded`);
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Failed to submit challenge.";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <PageContainer size="narrow" className="py-12 space-y-6">
        <LoadingState variant="panel" />
      </PageContainer>
    );
  }

  if (!challenge) {
    return (
      <PageContainer size="narrow" className="py-16 space-y-4">
        <Alert variant="destructive">
          <AlertTitle>Challenge not found</AlertTitle>
          <AlertDescription>{error ?? "Unable to load this challenge."}</AlertDescription>
        </Alert>
        <Button asChild variant="outline">
          <Link href="/challenges">
            <ArrowLeft className="h-4 w-4" />
            Back to Arena
          </Link>
        </Button>
      </PageContainer>
    );
  }

  return (
    <PageContainer size="narrow" className="space-y-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href="/challenges">
            <ArrowLeft className="h-4 w-4" />
            Back to Arena
          </Link>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link href="/challenges/leaderboard">
            <Trophy className="h-4 w-4" />
            Leaderboard
          </Link>
        </Button>
      </div>

      {/* Challenge Prompt Card */}
      <DashboardCard
        title={challenge.title}
        description={challenge.description}
        headerAction={
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline" className="capitalize">{challenge.cadence}</Badge>
            <Badge variant="secondary">{challenge.categoryLabel}</Badge>
            <Badge variant={challenge.difficulty === "beginner" ? "success" : challenge.difficulty === "intermediate" ? "accent" : "destructive"} className="capitalize">
              {challenge.difficulty}
            </Badge>
          </div>
        }
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1 text-primary font-semibold">
              <Zap className="h-3.5 w-3.5" />
              {challenge.baseXp} base XP (scales with score, difficulty &amp; streak)
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              Deadline: {formatTimestamp(challenge.deadlineAt)}
            </span>
          </div>
        }
      >
        <div className="rounded-lg bg-muted/40 p-4 text-sm leading-relaxed text-foreground whitespace-pre-wrap">
          {challenge.promptText}
        </div>
      </DashboardCard>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {/* Unlocked Badges Celebration */}
      {newBadges.length > 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <Alert variant="success" className="p-5">
            <Award className="h-5 w-5" />
            <AlertTitle className="text-base font-bold">
              Achievement{newBadges.length > 1 ? "s" : ""} Unlocked!
            </AlertTitle>
            <AlertDescription className="mt-2 space-y-2">
              {newBadges.map((b) => (
                <div key={b.key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background/70 px-3 py-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{b.name}</p>
                    <p className="text-xs text-muted-foreground">{b.description}</p>
                  </div>
                  <Badge variant="accent">+{b.xpReward} bonus XP</Badge>
                </div>
              ))}
            </AlertDescription>
          </Alert>
        </motion.div>
      ) : null}

      {/* Evaluation Result */}
      {evaluation ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <DashboardCard
            title={`Evaluation Result — ${evaluation.overallScore}/100`}
            description={`Evaluated server-side via ${evaluation.evaluatedByProvider}.`}
            headerAction={
              <Badge variant="success" className="font-mono">
                <Zap className="h-3 w-3" />+{evaluation.xpAwarded} XP
                {evaluation.bonusXp ? ` (+${evaluation.bonusXp} badge)` : ""}
              </Badge>
            }
          >
            <div className="space-y-5">
              <p className="text-sm leading-relaxed text-foreground">{evaluation.feedback}</p>

              <div className="space-y-3">
                {[
                  ["Correctness", evaluation.correctness],
                  ["Technical Understanding", evaluation.technicalUnderstanding],
                  ["Problem Solving", evaluation.problemSolving],
                  ["Response Quality", evaluation.responseQuality],
                  ["Communication", evaluation.communication],
                ].map(([label, val]) => (
                  <div key={String(label)} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium">{label}</span>
                      <span className="font-mono text-muted-foreground">{val}/100</span>
                    </div>
                    <Progress value={Number(val)} />
                  </div>
                ))}
              </div>

              <div className="rounded-lg bg-muted/40 p-3 text-xs font-mono text-muted-foreground">
                XP Formula: {evaluation.xpBreakdown.baseXp} base ×{" "}
                {evaluation.xpBreakdown.difficultyMultiplier} difficulty ×{" "}
                {evaluation.xpBreakdown.scoreFactor} score ×{" "}
                {(1 + evaluation.xpBreakdown.streakBonus).toFixed(2)} streak ={" "}
                <strong className="text-foreground">{evaluation.xpAwarded} XP</strong>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-success/25 bg-success/5 p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-success flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Strengths
                  </p>
                  <ul className="space-y-1 text-xs text-foreground">
                    {evaluation.strengths.map((s, i) => <li key={i}>• {s}</li>)}
                  </ul>
                </div>
                <div className="rounded-lg border border-warning/30 bg-warning/5 p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-warning-foreground dark:text-warning">
                    Improvements
                  </p>
                  <ul className="space-y-1 text-xs text-foreground">
                    {evaluation.improvements.map((s, i) => <li key={i}>• {s}</li>)}
                  </ul>
                </div>
              </div>

              {submittedText ? (
                <div className="border-t border-border pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                    Your Submitted Solution
                  </p>
                  <p className="text-sm whitespace-pre-wrap text-muted-foreground leading-relaxed">
                    {submittedText}
                  </p>
                </div>
              ) : null}
            </div>
          </DashboardCard>
        </motion.div>
      ) : (
        /* Submission Form */
        <DashboardCard
          title="Submit Your Solution"
          description="Only one submission per challenge is allowed to keep leaderboard rankings fair."
        >
          {challenge.isExpired ? (
            <Alert variant="warning">
              <AlertTitle>Deadline Passed</AlertTitle>
              <AlertDescription>
                This challenge is closed for new submissions. Pick another active challenge from the arena.
              </AlertDescription>
            </Alert>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <Textarea
                value={responseText}
                onChange={(e) => setResponseText(e.target.value)}
                placeholder="Write a clear, well-structured response explaining your reasoning..."
                className="min-h-[210px] text-sm leading-relaxed"
                disabled={isSubmitting}
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-xs text-muted-foreground">
                  {responseText.trim().length} / 8000 characters
                </span>
                <AppButton
                  type="submit"
                  loading={isSubmitting}
                  loadingText="Evaluating submission..."
                  leftIcon={<Send className="h-4 w-4" />}
                >
                  Submit Solution
                </AppButton>
              </div>
            </form>
          )}
        </DashboardCard>
      )}
    </PageContainer>
  );
}

export default function ChallengeDetailPage() {
  return (
    <ProtectedRoute requiredPermissions={["challenge:participate"]}>
      <ChallengeWorkspaceContent />
    </ProtectedRoute>
  );
}
