"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Info,
  Lightbulb,
  MessageSquare,
  RotateCcw,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppButton, DashboardCard, StatCard } from "@/components/shared";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltipCard, type ChartConfig } from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";
import { formatUptime } from "@/lib/utils";
import type { InterviewDifficulty } from "@/types/interview";
import type {
  CompanyReportData,
  CompanySessionSummary,
  CompanyTimelineEntry,
} from "@/types/recruiter";

const DIFF_MAP: Record<InterviewDifficulty, number> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
};

const roundChartConfig: ChartConfig = {
  averageScore: { label: "Round Score", color: "hsl(var(--chart-1))" },
};

const diffChartConfig: ChartConfig = {
  level: { label: "Difficulty", color: "hsl(var(--chart-2))" },
};

interface CompanyReportViewProps {
  session: CompanySessionSummary;
  report: CompanyReportData;
  timeline: CompanyTimelineEntry[];
  onRetry: () => void;
  isRetrying: boolean;
}

export function CompanyReportView({
  session,
  report,
  timeline,
  onRetry,
  isRetrying,
}: CompanyReportViewProps) {
  const meetsStrong = report.overallScore >= report.strongThreshold;
  const meetsPassing = report.overallScore >= report.passingThreshold;

  const roundData = report.roundPerformance.map((r) => ({
    name: r.label.replace(" Round", ""),
    averageScore: r.averageScore,
  }));

  const progressionData = report.difficultyProgression.map((step) => ({
    label: `Q${step.questionNumber}`,
    level: DIFF_MAP[step.difficulty],
  }));

  const dimensions = [
    { label: "Technical Accuracy", value: report.dimensionAverages.technicalAccuracy },
    { label: "Conceptual Understanding", value: report.dimensionAverages.conceptualUnderstanding },
    { label: "Completeness", value: report.dimensionAverages.completeness },
    { label: "Problem Solving", value: report.dimensionAverages.problemSolving },
    { label: "Communication Clarity", value: report.dimensionAverages.communicationClarity },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/recruiter">
              <ArrowLeft className="h-4 w-4" />
              Company Selection
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/recruiter/history">View History</Link>
          </Button>
        </div>

        <AppButton
          size="sm"
          loading={isRetrying}
          loadingText="Starting retry..."
          leftIcon={<RotateCcw className="h-4 w-4" />}
          onClick={onRetry}
        >
          Retry Simulation
        </AppButton>
      </div>

      {/* Prominent Simulation Disclaimer */}
      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>AI Simulation Feedback Only</AlertTitle>
        <AlertDescription>{report.simulationDisclaimer}</AlertDescription>
      </Alert>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Overall Score"
          value={`${report.overallScore}/100`}
          tone={meetsStrong ? "success" : meetsPassing ? "primary" : "warning"}
          icon={<Award className="h-4 w-4" />}
          badge={
            <Badge variant={meetsStrong ? "success" : meetsPassing ? "accent" : "warning"}>
              {meetsStrong ? "Above Strong" : meetsPassing ? "Meets Benchmark" : "Below Benchmark"}
            </Badge>
          }
          description={`${report.companyName} · ${report.targetRole}. Skipped and unanswered questions count as 0.`}
        />
        <StatCard
          label="Simulation Benchmark"
          value={`${report.passingThreshold} / ${report.strongThreshold}`}
          icon={<Target className="h-4 w-4" />}
          description="Passing / strong configurable thresholds."
        />
        <StatCard
          label="Attempted / Skipped"
          value={`${report.attemptedCount} / ${report.skippedCount}`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          description={`Out of ${report.totalQuestions} questions (Attempt #${session.attemptNumber})`}
        />
        <StatCard
          label="Duration Used"
          value={formatUptime(report.durationUsedSeconds)}
          icon={<Clock className="h-4 w-4" />}
          description={`Time budget: ${session.durationMinutes} min`}
        />
      </div>

      <DashboardCard
        title="Executive Simulation Summary"
        description={`${report.companyName}-style (${report.experienceLevel}) assessment for ${report.targetRole}.`}
      >
        <p className="text-sm leading-relaxed text-foreground">{report.executiveSummary}</p>
      </DashboardCard>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <DashboardCard
          title="Round-wise Performance"
          description={`Dashed line marks configurable passing benchmark (${report.passingThreshold}/100).`}
        >
          <ChartContainer config={roundChartConfig} className="h-60">
            <BarChart data={roundData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <ReferenceLine
                y={report.passingThreshold}
                stroke="hsl(var(--warning))"
                strokeDasharray="4 4"
              />
              <Tooltip content={<ChartTooltipCard valueSuffix="/100" />} />
              <Bar dataKey="averageScore" name="Score" fill="hsl(var(--chart-1))" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </DashboardCard>

        <DashboardCard
          title="Adaptive Difficulty Progression"
          description="1 = Beginner · 2 = Intermediate · 3 = Advanced"
        >
          <ChartContainer config={diffChartConfig} className="h-60">
            <LineChart data={progressionData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={[0.5, 3.5]}
                ticks={[1, 2, 3]}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<ChartTooltipCard />} />
              <Line
                type="stepAfter"
                dataKey="level"
                name="Difficulty"
                stroke="hsl(var(--chart-2))"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "hsl(var(--chart-2))" }}
              />
            </LineChart>
          </ChartContainer>
        </DashboardCard>
      </div>

      {/* Rubric + Standards */}
      <div className="grid gap-6 lg:grid-cols-2">
        <DashboardCard
          title="Evaluation Rubric Breakdown"
          description="Dimension averages cover answered questions only; skipped and unanswered questions count as 0 in Overall Score."
        >
          <div className="space-y-4">
            {dimensions.map((d) => (
              <div key={d.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{d.label}</span>
                  <span className="font-mono text-muted-foreground">{d.value}/100</span>
                </div>
                <Progress value={d.value} />
              </div>
            ))}
          </div>
        </DashboardCard>

        <div className="space-y-6">
          <DashboardCard title="Expected Performance Standards">
            <p className="text-sm leading-relaxed text-muted-foreground">
              {report.expectedPerformanceStandards}
            </p>
          </DashboardCard>
          <DashboardCard
            title="Communication Evaluation"
            headerAction={<MessageSquare className="h-4 w-4 text-primary" />}
          >
            <p className="text-sm leading-relaxed text-muted-foreground">
              {report.communicationEvaluation}
            </p>
          </DashboardCard>
        </div>
      </div>

      {/* Strengths / Weaknesses / Recommendations */}
      <div className="grid gap-6 md:grid-cols-3">
        <DashboardCard title="Technical Strengths" headerAction={<TrendingUp className="h-4 w-4 text-success" />}>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {report.technicalStrengths.length > 0 ? (
              report.technicalStrengths.map((s, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                  <span>{s}</span>
                </li>
              ))
            ) : (
              <li>No strong areas recorded yet.</li>
            )}
          </ul>
        </DashboardCard>

        <DashboardCard title="Weaknesses & Gaps" headerAction={<AlertTriangle className="h-4 w-4 text-warning" />}>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {report.weaknesses.length > 0 ? (
              report.weaknesses.map((w, i) => (
                <li key={i} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                  <span>{w}</span>
                </li>
              ))
            ) : (
              <li>No critical gaps detected.</li>
            )}
          </ul>
        </DashboardCard>

        <DashboardCard title="Improvement Recommendations" headerAction={<Lightbulb className="h-4 w-4 text-primary" />}>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {report.recommendations.map((r, i) => (
              <li key={i} className="flex items-start gap-2">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </DashboardCard>
      </div>

      {/* Suggested Topics */}
      <DashboardCard
        title="Suggested Preparation Topics"
        headerAction={<BookOpen className="h-4 w-4 text-primary" />}
      >
        <div className="flex flex-wrap gap-2">
          {report.suggestedTopics.map((topic, idx) => (
            <Badge key={idx} variant="outline" className="px-3 py-1 text-xs">
              {topic}
            </Badge>
          ))}
        </div>
      </DashboardCard>

      {/* Transcript */}
      <DashboardCard title="Round-by-Round Transcript">
        <Accordion type="single" collapsible className="w-full">
          {timeline.map(({ question, answer }) => (
            <AccordionItem key={question.id} value={question.id}>
              <AccordionTrigger className="hover:no-underline">
                <div className="flex flex-wrap items-center gap-2 text-left pr-4">
                  <Badge variant="outline" className="font-mono text-[11px]">
                    Q{question.questionNumber}
                  </Badge>
                  <Badge variant="secondary">{question.domain}</Badge>
                  <Badge variant="outline" className="capitalize">
                    {question.difficulty}
                  </Badge>
                  {answer?.isSkipped ? (
                    <Badge variant="warning">Skipped</Badge>
                  ) : answer?.evaluation ? (
                    <Badge variant={answer.evaluation.overallScore >= 70 ? "success" : "secondary"}>
                      {answer.evaluation.overallScore}/100
                    </Badge>
                  ) : null}
                  <span className="text-sm font-medium text-foreground line-clamp-1">
                    {question.concept}
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="space-y-3 pt-1">
                <div className="rounded-lg bg-muted/40 p-3 text-sm text-foreground">
                  {question.questionText}
                </div>
                {answer?.isSkipped ? (
                  <p className="text-xs italic text-muted-foreground">Skipped during simulation.</p>
                ) : answer ? (
                  <div className="space-y-3">
                    <p className="text-sm whitespace-pre-wrap text-foreground leading-relaxed">
                      {answer.answerText}
                    </p>
                    {answer.evaluation ? (
                      <div className="rounded-lg border border-border bg-background p-4 space-y-1.5">
                        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                          Feedback ({answer.evaluation.overallScore}/100)
                        </p>
                        <p className="text-sm text-muted-foreground">{answer.evaluation.feedback}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {answer.evaluation.difficultyReason}
                        </p>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </DashboardCard>
    </div>
  );
}
