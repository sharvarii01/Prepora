"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Mic,
  Play,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  AppButton,
  DashboardCard,
  EmptyState,
  LoadingState,
  PageContainer,
  PageHeader,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatTimestamp } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import {
  createInterview,
  fetchInterviewEngineStatus,
  fetchInterviews,
} from "@/services/interview.service";
import type {
  InterviewDifficulty,
  InterviewEngineStatus,
  InterviewSummary,
} from "@/types/interview";

const FALLBACK_DOMAINS = [
  "Java",
  "Python",
  "JavaScript",
  "React",
  "SQL",
  "DSA",
  "DBMS",
  "Operating Systems",
  "Computer Networks",
];

function InterviewsHubContent() {
  const router = useRouter();
  const [status, setStatus] = React.useState<InterviewEngineStatus | null>(null);
  const [history, setHistory] = React.useState<InterviewSummary[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Configuration form
  const [selectedDomains, setSelectedDomains] = React.useState<string[]>(["JavaScript", "DSA"]);
  const [difficulty, setDifficulty] = React.useState<InterviewDifficulty>("intermediate");
  const [durationMinutes, setDurationMinutes] = React.useState("20");
  const [totalQuestions, setTotalQuestions] = React.useState([6]);
  const [isStarting, setIsStarting] = React.useState(false);

  React.useEffect(() => {
    Promise.all([fetchInterviewEngineStatus(), fetchInterviews()])
      .then(([engineStatus, list]) => {
        setStatus(engineStatus);
        setHistory(list);
      })
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : "Failed to load interview engine.")
      )
      .finally(() => setIsLoading(false));
  }, []);

  const domains = status?.supportedDomains ?? FALLBACK_DOMAINS;

  const toggleDomain = (domain: string) => {
    setSelectedDomains((prev) => {
      if (prev.includes(domain)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== domain);
      }
      if (prev.length >= 5) {
        toast.info("Select up to 5 domains per interview session.");
        return prev;
      }
      return [...prev, domain];
    });
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedDomains.length === 0) {
      toast.error("Please select at least one technical domain.");
      return;
    }

    setIsStarting(true);
    setError(null);
    try {
      const res = await createInterview({
        domains: selectedDomains,
        difficulty,
        durationMinutes: Number(durationMinutes),
        totalQuestions: totalQuestions[0],
      });
      toast.success("Adaptive interview initialized!");
      router.push(`/interviews/${res.interview.id}`);
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Unable to start interview session.";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <PageContainer size="wide" className="space-y-8 py-10">
      <PageHeader
        eyebrow="Adaptive AI Engine"
        title="Technical Interview Studio"
        description="Configure your interview scope and practice with dynamic AI-generated questions that adapt in real time to your answers."
        badge={
          status ? (
            <Badge variant={status.configured ? "success" : "warning"}>
              <Sparkles className="h-3 w-3" />
              {status.configured
                ? `${status.provider === "groq" ? "Groq" : "Gemini"} Ready (${status.model})`
                : `${status.provider === "groq" ? "GROQ_API_KEY" : "GEMINI_API_KEY"} Not Set`}
            </Badge>
          ) : null
        }
      />

      {status && !status.configured ? (
        <Alert variant="warning">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>
            {status.provider === "groq" ? "Groq API key required" : "Google Gemini API key required"}
          </AlertTitle>
          <AlertDescription>
            This module uses real AI question generation and evaluation (no mock responses). Add a
            valid{" "}
            <code className="font-mono text-xs">
              {status.provider === "groq" ? "GROQ_API_KEY" : "GEMINI_API_KEY"}
            </code>{" "}
            in <code className="font-mono text-xs">backend/.env</code> and restart the backend
            server before starting an interview.
          </AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Interview Engine Notice</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Configuration Panel */}
        <div className="lg:col-span-5">
          <DashboardCard
            title="Start New Interview"
            description="Every subsequent question adapts based on your evaluation scores and covered concepts."
          >
            <form onSubmit={(e) => void handleStart(e)} className="space-y-6">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Label>Technical Domains ({selectedDomains.length}/5)</Label>
                </div>
                <div className="flex flex-wrap gap-2">
                  {domains.map((domain) => {
                    const active = selectedDomains.includes(domain);
                    return (
                      <button
                        key={domain}
                        type="button"
                        onClick={() => toggleDomain(domain)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? "border-primary bg-primary text-primary-foreground shadow-sm"
                            : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
                        }`}
                      >
                        {domain}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Starting Difficulty</Label>
                  <Select
                    value={difficulty}
                    onValueChange={(v) => setDifficulty(v as InterviewDifficulty)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Duration</Label>
                  <Select value={durationMinutes} onValueChange={setDurationMinutes}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10 minutes</SelectItem>
                      <SelectItem value="15">15 minutes</SelectItem>
                      <SelectItem value="20">20 minutes</SelectItem>
                      <SelectItem value="30">30 minutes</SelectItem>
                      <SelectItem value="45">45 minutes</SelectItem>
                      <SelectItem value="60">60 minutes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <Label>Number of Questions</Label>
                  <span className="font-mono text-xs font-semibold text-primary">
                    {totalQuestions[0]} questions
                  </span>
                </div>
                <Slider
                  value={totalQuestions}
                  onValueChange={setTotalQuestions}
                  min={3}
                  max={15}
                  step={1}
                />
              </div>

              <AppButton
                type="submit"
                size="lg"
                className="w-full"
                loading={isStarting}
                loadingText="Generating opening question..."
                leftIcon={<Play className="h-4 w-4" />}
                disabled={status !== null && !status.configured}
              >
                Start Adaptive Interview
              </AppButton>
            </form>
          </DashboardCard>
        </div>

        {/* History Panel */}
        <div className="lg:col-span-7">
          <DashboardCard
            title="Your Interview Sessions"
            description="Resume an in-progress interview or review completed evaluation reports."
            contentClassName="p-0"
          >
            {isLoading ? (
              <div className="p-6">
                <LoadingState variant="lines" count={5} />
              </div>
            ) : history.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Mic className="h-5 w-5" />}
                  title="No interviews yet"
                  description="Configure your domains, difficulty, and duration to launch your first adaptive AI technical interview."
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Session</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden sm:table-cell">Score</TableHead>
                    <TableHead className="hidden md:table-cell">Started</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((session) => (
                    <TableRow key={session.id}>
                      <TableCell>
                        <p className="text-sm font-medium text-foreground">{session.title}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-2">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {session.durationMinutes}m
                          </span>
                          <span>
                            {session.attemptedCount + session.skippedCount}/{session.totalQuestions} Qs
                          </span>
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={session.status === "completed" ? "success" : "accent"}
                          className="capitalize"
                        >
                          {session.status.replace("_", " ")}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell font-mono text-xs">
                        {session.overallScore !== null && session.overallScore !== undefined
                          ? `${session.overallScore}/100`
                          : "—"}
                      </TableCell>
                      <TableCell className="hidden md:table-cell font-mono text-xs text-muted-foreground">
                        {formatTimestamp(session.startedAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/interviews/${session.id}`}>
                            {session.status === "completed" ? "Report" : "Resume"}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DashboardCard>
        </div>
      </div>
    </PageContainer>
  );
}

export default function InterviewsPage() {
  return (
    <ProtectedRoute requiredPermissions={["interview:read"]}>
      <InterviewsHubContent />
    </ProtectedRoute>
  );
}
