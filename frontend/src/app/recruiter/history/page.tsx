"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Building2,
  CheckCircle2,
  History,
  MoreHorizontal,
  RotateCcw,
} from "lucide-react";
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  DashboardCard,
  EmptyState,
  LoadingState,
  PageContainer,
  PageHeader,
  StatCard,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltipCard, type ChartConfig } from "@/components/ui/chart";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { fetchRecruiterSessions, retryRecruiterSession } from "@/services/recruiter.service";
import type { CompanySessionsListResponse } from "@/types/recruiter";

const progressConfig: ChartConfig = {
  score: { label: "Simulation Score", color: "hsl(var(--chart-1))" },
};

function RecruiterHistoryContent() {
  const router = useRouter();
  const [data, setData] = React.useState<CompanySessionsListResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [retryingId, setRetryingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetchRecruiterSessions()
      .then((res) => setData(res))
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : "Failed to load simulation history.")
      )
      .finally(() => setIsLoading(false));
  }, []);

  const handleRetry = async (sessionId: string) => {
    setRetryingId(sessionId);
    try {
      const res = await retryRecruiterSession(sessionId);
      toast.success(`Retry attempt #${res.session.attemptNumber} started!`);
      router.push(`/recruiter/${res.session.id}`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to retry simulation.");
    } finally {
      setRetryingId(null);
    }
  };

  const chartData = (data?.sessions ?? [])
    .filter((s) => s.status === "completed" && s.overallScore !== null)
    .slice()
    .reverse()
    .map((s, idx) => ({
      attempt: `#${idx + 1} ${s.companyName}`,
      score: s.overallScore ?? 0,
    }));

  return (
    <PageContainer size="wide" className="space-y-8 py-10">
      <PageHeader
        eyebrow="Simulation Progress"
        title="Recruiter Simulation History"
        description="Track attempts across companies and roles, compare scores over time, and retry past configurations."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/recruiter">
              <ArrowLeft className="h-4 w-4" />
              Company Selection
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <div className="space-y-4">
          <LoadingState variant="cards" count={4} />
          <LoadingState variant="panel" />
        </div>
      ) : error ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to load history</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Attempts" value={data.stats.totalAttempts} icon={<History className="h-4 w-4" />} tone="primary" />
            <StatCard label="Completed" value={data.stats.completedCount} icon={<CheckCircle2 className="h-4 w-4" />} tone="success" />
            <StatCard label="Average Score" value={data.stats.completedCount > 0 ? `${data.stats.averageScore}/100` : "—"} icon={<Award className="h-4 w-4" />} />
            <StatCard label="Companies Practiced" value={data.stats.companiesPracticed} icon={<Building2 className="h-4 w-4" />} />
          </div>

          {chartData.length > 0 ? (
            <DashboardCard title="Historical Score Trend" description="Scores from completed simulations in chronological order.">
              <ChartContainer config={progressConfig} className="h-56">
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="attempt" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltipCard valueSuffix="/100" />} />
                  <Line type="monotone" dataKey="score" name="Score" stroke="hsl(var(--chart-1))" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ChartContainer>
            </DashboardCard>
          ) : null}

          <DashboardCard title="All Simulation Attempts" contentClassName="p-0">
            {data.sessions.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Building2 className="h-5 w-5" />}
                  title="No simulations completed yet"
                  description="Pick a company profile to run your first realistic multi-round simulation."
                  action={
                    <Button asChild>
                      <Link href="/recruiter">Browse Companies</Link>
                    </Button>
                  }
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Company &amp; Role</TableHead>
                    <TableHead className="hidden md:table-cell">Rounds</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden sm:table-cell">Score</TableHead>
                    <TableHead className="hidden lg:table-cell">Started</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.sessions.map((session) => {
                    const doneRounds = session.rounds.filter((r) => r.status === "completed").length;
                    return (
                      <TableRow key={session.id}>
                        <TableCell>
                          <div className="space-y-0.5">
                            <p className="text-sm font-medium text-foreground">
                              {session.companyName} · {session.targetRole}
                            </p>
                            <p className="text-xs text-muted-foreground capitalize">
                              Attempt #{session.attemptNumber} · {session.experienceLevel}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell font-mono text-xs text-muted-foreground">
                          {doneRounds}/{session.rounds.length} rounds
                        </TableCell>
                        <TableCell>
                          <Badge variant={session.status === "completed" ? "success" : "accent"} className="capitalize">
                            {session.status.replace("_", " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell font-mono text-xs">
                          {session.overallScore !== null ? `${session.overallScore}/100` : "—"}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell font-mono text-xs text-muted-foreground">
                          {formatTimestamp(session.startedAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" aria-label="Simulation actions">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild>
                                <Link href={`/recruiter/${session.id}`}>
                                  {session.status === "completed" ? "View Report" : "Resume Simulation"}
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={retryingId === session.id}
                                onClick={() => void handleRetry(session.id)}
                              >
                                <RotateCcw className="h-4 w-4" />
                                <span>Retry Configuration</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </DashboardCard>
        </>
      ) : null}
    </PageContainer>
  );
}

export default function RecruiterHistoryPage() {
  return (
    <ProtectedRoute requiredPermissions={["simulation:access"]}>
      <RecruiterHistoryContent />
    </ProtectedRoute>
  );
}
