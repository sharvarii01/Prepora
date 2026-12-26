"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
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
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { InterviewReportView } from "@/components/interviews/interview-report-view";
import {
  AppButton,
  ConfirmDialog,
  DashboardCard,
  LoadingState,
  PageContainer,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/services/api";
import {
  endInterview,
  fetchInterviewDetail,
  skipInterviewQuestion,
  submitAnswer,
} from "@/services/interview.service";
import type {
  AnswerEvaluation,
  InterviewDifficulty,
  InterviewQuestionItem,
  InterviewReportData,
  InterviewSummary,
  InterviewTimelineEntry,
} from "@/types/interview";

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function difficultyVariant(diff: InterviewDifficulty): "success" | "accent" | "destructive" {
  if (diff === "beginner") return "success";
  if (diff === "intermediate") return "accent";
  return "destructive";
}

function InterviewWorkspaceContent() {
  const params = useParams<{ interviewId: string }>();
  const interviewId = params.interviewId;

  const [interview, setInterview] = React.useState<InterviewSummary | null>(null);
  const [currentQuestion, setCurrentQuestion] = React.useState<InterviewQuestionItem | null>(null);
  const [timeline, setTimeline] = React.useState<InterviewTimelineEntry[]>([]);
  const [report, setReport] = React.useState<InterviewReportData | null>(null);

  const [answerText, setAnswerText] = React.useState("");
  const [pendingNextQuestion, setPendingNextQuestion] =
    React.useState<InterviewQuestionItem | null>(null);
  const [lastEvaluation, setLastEvaluation] = React.useState<{
    evaluation: AnswerEvaluation;
    previousDifficulty: InterviewDifficulty;
  } | null>(null);

  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isSkipping, setIsSkipping] = React.useState(false);
  const [isEnding, setIsEnding] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [remainingSeconds, setRemainingSeconds] = React.useState(0);
  const questionStartRef = React.useRef<number>(Date.now());

  const loadSession = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const payload = await fetchInterviewDetail(interviewId);
      setInterview(payload.interview);
      setCurrentQuestion(payload.currentQuestion);
      setTimeline(payload.timeline);
      setReport(payload.report);
      questionStartRef.current = Date.now();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load interview session.");
    } finally {
      setIsLoading(false);
    }
  }, [interviewId]);

  React.useEffect(() => {
    void loadSession();
  }, [loadSession]);

  // Countdown timer
  React.useEffect(() => {
    if (!interview || interview.status !== "in_progress") return;
    const tick = () => {
      const diff = Math.floor((new Date(interview.endsAt).getTime() - Date.now()) / 1000);
      setRemainingSeconds(Math.max(0, diff));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [interview]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQuestion || !interview) return;

    const trimmed = answerText.trim();
    if (trimmed.length < 10) {
      toast.error("Please write at least 10 characters or use Skip Question.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    const timeTakenSeconds = Math.max(1, Math.floor((Date.now() - questionStartRef.current) / 1000));

    try {
      const result = await submitAnswer(interview.id, {
        questionId: currentQuestion.id,
        answerText: trimmed,
        timeTakenSeconds,
      });

      setInterview(result.interview);
      setTimeline((prev) => [
        ...prev,
        {
          question: { ...currentQuestion, status: "answered" },
          answer: result.answer,
        },
      ]);
      setLastEvaluation({
        evaluation: result.evaluation,
        previousDifficulty: currentQuestion.difficulty,
      });
      setAnswerText("");

      if (result.completed && result.report) {
        setReport(result.report);
        setCurrentQuestion(null);
        setPendingNextQuestion(null);
        toast.success("Interview completed! Your final report is ready.");
      } else {
        setPendingNextQuestion(result.nextQuestion);
        toast.success(`Answer scored ${result.evaluation.overallScore}/100`);
      }
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Failed to evaluate answer.";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdvanceNext = () => {
    if (!pendingNextQuestion) return;
    setCurrentQuestion(pendingNextQuestion);
    setPendingNextQuestion(null);
    setLastEvaluation(null);
    questionStartRef.current = Date.now();
  };

  const handleSkip = async () => {
    if (!currentQuestion || !interview) return;
    setIsSkipping(true);
    setError(null);
    const timeTakenSeconds = Math.max(1, Math.floor((Date.now() - questionStartRef.current) / 1000));

    try {
      const result = await skipInterviewQuestion(interview.id, {
        questionId: currentQuestion.id,
        timeTakenSeconds,
      });

      setInterview(result.interview);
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
      setLastEvaluation(null);

      if (result.completed && result.report) {
        setReport(result.report);
        setCurrentQuestion(null);
        setPendingNextQuestion(null);
        toast.info("Interview completed. Report generated.");
      } else {
        setCurrentQuestion(result.nextQuestion);
        questionStartRef.current = Date.now();
        toast.info(result.reason);
      }
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Failed to skip question.";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSkipping(false);
    }
  };

  const handleEndInterview = async () => {
    if (!interview) return;
    setIsEnding(true);
    setError(null);
    try {
      const result = await endInterview(interview.id);
      setInterview(result.interview);
      setReport(result.report);
      setCurrentQuestion(null);
      setPendingNextQuestion(null);
      setLastEvaluation(null);
      toast.success("Interview ended. Final report generated.");
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Failed to end interview.";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsEnding(false);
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

  if (!interview) {
    return (
      <PageContainer size="narrow" className="py-16 space-y-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Interview not found</AlertTitle>
          <AlertDescription>{error ?? "This interview session could not be loaded."}</AlertDescription>
        </Alert>
        <Button asChild variant="outline">
          <Link href="/interviews">
            <ArrowLeft className="h-4 w-4" />
            Back to Interviews
          </Link>
        </Button>
      </PageContainer>
    );
  }

  if (report && interview.status === "completed") {
    return (
      <PageContainer size="wide" className="py-10">
        <InterviewReportView interview={interview} report={report} timeline={timeline} />
      </PageContainer>
    );
  }

  const completedCount = interview.attemptedCount + interview.skippedCount;
  const progressPercent = Math.round((completedCount / interview.totalQuestions) * 100);
  const timerUrgent = remainingSeconds > 0 && remainingSeconds <= 120;

  return (
    <PageContainer size="wide" className="space-y-6 py-8">
      {/* Workspace Header */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-soft md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-lg font-bold text-foreground">{interview.title}</h1>
            <Badge
              variant={difficultyVariant(interview.currentDifficulty)}
              className="capitalize"
            >
              {interview.currentDifficulty}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Question {interview.currentQuestionNumber} of {interview.totalQuestions} ·{" "}
            {interview.attemptedCount} answered · {interview.skippedCount} skipped
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-sm font-semibold ${
              timerUrgent
                ? "border-destructive/40 bg-destructive/10 text-destructive"
                : "border-border bg-background text-foreground"
            }`}
          >
            <Clock className="h-4 w-4" />
            {formatClock(remainingSeconds)}
          </div>

          <ConfirmDialog
            trigger={
              <AppButton
                variant="outline"
                size="sm"
                loading={isEnding}
                loadingText="Generating report..."
                leftIcon={<StopCircle className="h-4 w-4 text-destructive" />}
              >
                End Interview
              </AppButton>
            }
            title="End interview and generate report?"
            description="Your session will finish immediately and PREPORA will generate a final report based on your evaluated responses so far."
            confirmLabel="End & Generate Report"
            destructive
            onConfirm={() => void handleEndInterview()}
          />
        </div>
      </div>

      <Progress value={progressPercent} className="h-1.5" />

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>AI Service Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {/* Feedback View (between questions) */}
      {lastEvaluation && pendingNextQuestion ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-6"
        >
          <DashboardCard
            title={`Evaluation Feedback — ${lastEvaluation.evaluation.overallScore}/100`}
            description={lastEvaluation.evaluation.difficultyReason}
            headerAction={
              <Badge
                variant={
                  lastEvaluation.evaluation.overallScore >= 80
                    ? "success"
                    : lastEvaluation.evaluation.overallScore < 50
                      ? "warning"
                      : "secondary"
                }
              >
                {lastEvaluation.evaluation.recommendedNextDifficulty !==
                lastEvaluation.previousDifficulty ? (
                  lastEvaluation.evaluation.overallScore >= 80 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )
                ) : null}
                Next: {lastEvaluation.evaluation.recommendedNextDifficulty}
              </Badge>
            }
          >
            <div className="space-y-6">
              <p className="text-sm leading-relaxed text-foreground">
                {lastEvaluation.evaluation.feedback}
              </p>

              <div className="grid gap-3 sm:grid-cols-5">
                {[
                  ["Accuracy", lastEvaluation.evaluation.technicalAccuracy],
                  ["Concepts", lastEvaluation.evaluation.conceptualUnderstanding],
                  ["Completeness", lastEvaluation.evaluation.completeness],
                  ["Problem Solving", lastEvaluation.evaluation.problemSolving],
                  ["Clarity", lastEvaluation.evaluation.communicationClarity],
                ].map(([label, score]) => (
                  <div
                    key={String(label)}
                    className="rounded-lg border border-border bg-muted/30 p-3 text-center"
                  >
                    <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
                    <p className="mt-1 font-display text-lg font-bold text-foreground">
                      {score}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-success/25 bg-success/5 p-4 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-success flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Strengths
                  </p>
                  <ul className="space-y-1 text-xs text-foreground">
                    {lastEvaluation.evaluation.strengths.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-warning/30 bg-warning/5 p-4 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-warning-foreground dark:text-warning">
                    Improvements
                  </p>
                  <ul className="space-y-1 text-xs text-foreground">
                    {lastEvaluation.evaluation.improvements.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex justify-end">
                <Button size="lg" onClick={handleAdvanceNext}>
                  Next Question ({pendingNextQuestion.questionNumber}/{interview.totalQuestions})
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </DashboardCard>
        </motion.div>
      ) : currentQuestion ? (
        /* Active Question View */
        <motion.div
          key={currentQuestion.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-5"
        >
          <DashboardCard
            headerAction={
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{currentQuestion.domain}</Badge>
                <Badge
                  variant={difficultyVariant(currentQuestion.difficulty)}
                  className="capitalize"
                >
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
            title={`Question ${currentQuestion.questionNumber}`}
            description={`Concept: ${currentQuestion.concept}`}
          >
            <p className="text-base font-medium leading-relaxed text-foreground sm:text-lg">
              {currentQuestion.questionText}
            </p>
          </DashboardCard>

          <DashboardCard
            title="Your Response"
            description="Explain your reasoning clearly, including complexity or trade-offs where relevant."
          >
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <Textarea
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Type your technical answer here..."
                className="min-h-[190px] text-sm leading-relaxed"
                disabled={isSubmitting || isSkipping}
              />

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="font-mono text-xs text-muted-foreground">
                  {answerText.trim().length} / 8000 characters
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <AppButton
                    type="button"
                    variant="outline"
                    loading={isSkipping}
                    loadingText="Skipping..."
                    disabled={isSubmitting}
                    leftIcon={<SkipForward className="h-4 w-4" />}
                    onClick={() => void handleSkip()}
                  >
                    Skip Question
                  </AppButton>

                  <AppButton
                    type="submit"
                    loading={isSubmitting}
                    loadingText="Evaluating answer..."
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

export default function InterviewSessionPage() {
  return (
    <ProtectedRoute requiredPermissions={["interview:read"]}>
      <InterviewWorkspaceContent />
    </ProtectedRoute>
  );
}
