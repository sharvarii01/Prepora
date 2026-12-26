"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Send,
  SkipForward,
  Sparkles,
  StopCircle,
} from "lucide-react";
import { toast } from "sonner";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { CompanyReportView } from "@/components/recruiter/company-report-view";
import {
  AppButton,
  ConfirmDialog,
  DashboardCard,
  LoadingState,
  PageContainer,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/services/api";
import {
  endRecruiterSession,
  fetchRecruiterSessionDetail,
  retryRecruiterSession,
  skipRecruiterQuestion,
  submitRecruiterAnswer,
} from "@/services/recruiter.service";
import type { InterviewDifficulty } from "@/types/interview";
import type {
  CompanyEvaluation,
  CompanyProfileItem,
  CompanyQuestionItem,
  CompanyReportData,
  CompanySessionSummary,
  CompanyTimelineEntry,
} from "@/types/recruiter";

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

function diffVariant(diff: InterviewDifficulty): "success" | "accent" | "destructive" {
  if (diff === "beginner") return "success";
  if (diff === "intermediate") return "accent";
  return "destructive";
}

function RecruiterWorkspaceContent() {
  const params = useParams<{ sessionId: string }>();
  const router = useRouter();
  const sessionId = params.sessionId;

  const [session, setSession] = React.useState<CompanySessionSummary | null>(null);
  const [company, setCompany] = React.useState<CompanyProfileItem | null>(null);
  const [currentQuestion, setCurrentQuestion] = React.useState<CompanyQuestionItem | null>(null);
  const [timeline, setTimeline] = React.useState<CompanyTimelineEntry[]>([]);
  const [report, setReport] = React.useState<CompanyReportData | null>(null);

  const [answerText, setAnswerText] = React.useState("");
  const [pendingNext, setPendingNext] = React.useState<CompanyQuestionItem | null>(null);
  const [lastEval, setLastEval] = React.useState<CompanyEvaluation | null>(null);

  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isSkipping, setIsSkipping] = React.useState(false);
  const [isEnding, setIsEnding] = React.useState(false);
  const [isRetrying, setIsRetrying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = React.useState(0);
  const startRef = React.useRef<number>(Date.now());

  const load = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const detail = await fetchRecruiterSessionDetail(sessionId);
      setSession(detail.session);
      setCompany(detail.company);
      setCurrentQuestion(detail.currentQuestion);
      setTimeline(detail.timeline);
      setReport(detail.report);
      startRef.current = Date.now();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load simulation.");
    } finally {
      setIsLoading(false);
    }
  }, [sessionId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    if (!session || session.status !== "in_progress") return;
    const tick = () =>
      setRemainingSeconds(
        Math.max(0, Math.floor((new Date(session.endsAt).getTime() - Date.now()) / 1000))
      );
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [session]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !currentQuestion) return;
    const trimmed = answerText.trim();
    if (trimmed.length < 10) {
      toast.error("Please enter at least 10 characters or skip the question.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    const timeTakenSeconds = Math.max(1, Math.floor((Date.now() - startRef.current) / 1000));
    try {
      const res = await submitRecruiterAnswer(session.id, {
        questionId: currentQuestion.id,
        answerText: trimmed,
        timeTakenSeconds,
      });
      setSession(res.session);
      setTimeline((prev) => [
        ...prev,
        { question: { ...currentQuestion, status: "answered" }, answer: res.answer },
      ]);
      setLastEval(res.evaluation);
      setAnswerText("");

      if (res.completed && res.report) {
        setReport(res.report);
        setCurrentQuestion(null);
        setPendingNext(null);
        toast.success("Simulation completed! Report ready.");
      } else {
        setPendingNext(res.nextQuestion);
        toast.success(`Scored ${res.evaluation.overallScore}/100`);
      }
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Evaluation failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSkip = async () => {
    if (!session || !currentQuestion) return;
    setIsSkipping(true);
    const timeTakenSeconds = Math.max(1, Math.floor((Date.now() - startRef.current) / 1000));
    try {
      const res = await skipRecruiterQuestion(session.id, {
        questionId: currentQuestion.id,
        timeTakenSeconds,
      });
      setSession(res.session);
      setTimeline((prev) => [
        ...prev,
        {
          question: { ...currentQuestion, status: "skipped" },
          answer: {
            id: `skip-${currentQuestion.id}`,
            questionId: currentQuestion.id,
            answerText: "",
            isSkipped: true,
            timeTakenSeconds,
            evaluation: null,
            createdAt: new Date().toISOString(),
          },
        },
      ]);
      setAnswerText("");
      setLastEval(null);
      if (res.completed && res.report) {
        setReport(res.report);
        setCurrentQuestion(null);
        setPendingNext(null);
      } else {
        setCurrentQuestion(res.nextQuestion);
        startRef.current = Date.now();
      }
      toast.info(res.reason);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to skip question.");
    } finally {
      setIsSkipping(false);
    }
  };

  const handleEnd = async () => {
    if (!session) return;
    setIsEnding(true);
    try {
      const res = await endRecruiterSession(session.id);
      setSession(res.session);
      setReport(res.report);
      setCurrentQuestion(null);
      setPendingNext(null);
      setLastEval(null);
      toast.success("Simulation ended. Report generated.");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to end simulation.");
    } finally {
      setIsEnding(false);
    }
  };

  const handleRetry = async () => {
    if (!session) return;
    setIsRetrying(true);
    try {
      const res = await retryRecruiterSession(session.id);
      toast.success(`Retry attempt #${res.session.attemptNumber} started!`);
      router.push(`/recruiter/${res.session.id}`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Retry failed.");
    } finally {
      setIsRetrying(false);
    }
  };

  if (isLoading) {
    return (
      <PageContainer size="wide" className="py-12 space-y-6">
        <LoadingState variant="lines" count={2} className="max-w-md" />
        <LoadingState variant="panel" />
      </PageContainer>
    );
  }

  if (!session) {
    return (
      <PageContainer size="narrow" className="py-16 space-y-4">
        <Alert variant="destructive">
          <AlertTitle>Simulation not found</AlertTitle>
          <AlertDescription>{error ?? "Could not locate this session."}</AlertDescription>
        </Alert>
        <Button asChild variant="outline">
          <Link href="/recruiter">
            <ArrowLeft className="h-4 w-4" />
            Back to Company Selection
          </Link>
        </Button>
      </PageContainer>
    );
  }

  if (report && session.status === "completed") {
    return (
      <PageContainer size="wide" className="py-10">
        <CompanyReportView
          session={session}
          report={report}
          timeline={timeline}
          onRetry={() => void handleRetry()}
          isRetrying={isRetrying}
        />
      </PageContainer>
    );
  }

  const completedQs = session.rounds.reduce((s, r) => s + r.attemptedCount + r.skippedCount, 0);
  const progressPct = Math.round((completedQs / session.totalQuestions) * 100);

  return (
    <PageContainer size="wide" className="space-y-6 py-8">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-soft md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3.5">
          <Avatar className="h-10 w-10 rounded-lg border-0">
            <AvatarFallback
              className="rounded-lg text-xs font-bold text-white"
              style={{ backgroundColor: company?.brandAccent ?? "#4338CA" }}
            >
              {company?.shortCode ?? session.companyName.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-lg font-bold text-foreground">
                {session.companyName} · {session.targetRole}
              </h1>
              <Badge variant={diffVariant(session.currentDifficulty)} className="capitalize">
                {session.currentDifficulty}
              </Badge>
              <Badge variant="outline" className="text-[10px]">
                Attempt #{session.attemptNumber}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground capitalize">
              {session.experienceLevel} level · {completedQs}/{session.totalQuestions} questions completed
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-sm font-semibold">
            <Clock className="h-4 w-4 text-primary" />
            {formatClock(remainingSeconds)}
          </div>
          <ConfirmDialog
            trigger={
              <AppButton
                variant="outline"
                size="sm"
                loading={isEnding}
                loadingText="Finalizing..."
                leftIcon={<StopCircle className="h-4 w-4 text-destructive" />}
              >
                End Simulation
              </AppButton>
            }
            title="End simulation early?"
            description="PREPORA will generate a company-style simulation report from your evaluated responses so far."
            confirmLabel="End & View Report"
            destructive
            onConfirm={() => void handleEnd()}
          />
        </div>
      </div>

      {/* Round Stepper */}
      <div className="flex flex-wrap gap-2">
        {session.rounds.map((r, idx) => (
          <Badge
            key={r.roundType}
            variant={
              r.status === "completed"
                ? "success"
                : idx === session.currentRoundIndex
                  ? "default"
                  : "outline"
            }
            className="gap-1.5 px-3 py-1 text-xs"
          >
            {r.status === "completed" ? <CheckCircle2 className="h-3 w-3" /> : null}
            {r.label} ({r.attemptedCount + r.skippedCount}/{r.questionCount})
          </Badge>
        ))}
      </div>

      <Progress value={progressPct} className="h-1.5" />

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {lastEval && pendingNext ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <DashboardCard
            title={`Round Evaluation — ${lastEval.overallScore}/100`}
            description={lastEval.difficultyReason}
            headerAction={
              <Badge variant={lastEval.overallScore >= 75 ? "success" : "secondary"}>
                Next: {lastEval.recommendedNextDifficulty}
              </Badge>
            }
          >
            <div className="space-y-5">
              <p className="text-sm leading-relaxed text-foreground">{lastEval.feedback}</p>
              <div className="grid gap-3 sm:grid-cols-5">
                {[
                  ["Accuracy", lastEval.technicalAccuracy],
                  ["Concepts", lastEval.conceptualUnderstanding],
                  ["Completeness", lastEval.completeness],
                  ["Problem Solving", lastEval.problemSolving],
                  ["Clarity", lastEval.communicationClarity],
                ].map(([label, score]) => (
                  <div key={String(label)} className="rounded-lg border border-border bg-muted/30 p-3 text-center">
                    <p className="text-[11px] text-muted-foreground">{label}</p>
                    <p className="mt-1 font-display text-lg font-bold">{score}</p>
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <Button
                  size="lg"
                  onClick={() => {
                    setCurrentQuestion(pendingNext);
                    setPendingNext(null);
                    setLastEval(null);
                    startRef.current = Date.now();
                  }}
                >
                  Continue to Q{pendingNext.questionNumber} ({pendingNext.domain})
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </DashboardCard>
        </motion.div>
      ) : currentQuestion ? (
        <motion.div key={currentQuestion.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
          <DashboardCard
            title={`Question ${currentQuestion.questionNumber} — ${currentQuestion.domain}`}
            description={`Concept: ${currentQuestion.concept}`}
            headerAction={
              <div className="flex flex-wrap gap-2">
                <Badge variant={diffVariant(currentQuestion.difficulty)} className="capitalize">
                  {currentQuestion.difficulty}
                </Badge>
                {currentQuestion.isFollowUp ? (
                  <Badge variant="accent">
                    <Sparkles className="h-3 w-3" />
                    Follow-up
                  </Badge>
                ) : null}
              </div>
            }
          >
            <p className="text-base font-medium leading-relaxed text-foreground sm:text-lg">
              {currentQuestion.questionText}
            </p>
          </DashboardCard>

          <DashboardCard title="Your Answer">
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <Textarea
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Write a clear, structured answer tailored to this round..."
                className="min-h-[190px] text-sm leading-relaxed"
                disabled={isSubmitting || isSkipping}
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-xs text-muted-foreground">
                  {answerText.trim().length} / 8000 characters
                </span>
                <div className="flex gap-2">
                  <AppButton
                    type="button"
                    variant="outline"
                    loading={isSkipping}
                    loadingText="Skipping..."
                    disabled={isSubmitting}
                    leftIcon={<SkipForward className="h-4 w-4" />}
                    onClick={() => void handleSkip()}
                  >
                    Skip
                  </AppButton>
                  <AppButton
                    type="submit"
                    loading={isSubmitting}
                    loadingText="Evaluating..."
                    disabled={isSkipping}
                    leftIcon={<Send className="h-4 w-4" />}
                  >
                    Submit Answer
                  </AppButton>
                </div>
              </div>
            </form>
          </DashboardCard>
        </motion.div>
      ) : null}
    </PageContainer>
  );
}

export default function RecruiterSessionPage() {
  return (
    <ProtectedRoute requiredPermissions={["simulation:access"]}>
      <RecruiterWorkspaceContent />
    </ProtectedRoute>
  );
}
