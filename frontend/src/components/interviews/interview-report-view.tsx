"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Lightbulb,
  MessageSquare,
  SkipForward,
  Target,
  TrendingUp,
  AlertTriangle,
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
import { DashboardCard, StatCard } from "@/components/shared";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltipCard, type ChartConfig } from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";
import { formatUptime } from "@/lib/utils";
import type {
  InterviewDifficulty,
  InterviewReportData,
  InterviewSummary,
  InterviewTimelineEntry,
} from "@/types/interview";

const DIFF_NUMERIC: Record<InterviewDifficulty, number> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
};

const topicChartConfig: ChartConfig = {
  averageScore: { label: "Average Score", color: "hsl(var(--chart-1))" },
};

const progressionChartConfig: ChartConfig = {
  level: { label: "Difficulty Level", color: "hsl(var(--chart-2))" },
};

interface InterviewReportViewProps {
  interview: InterviewSummary;
  report: InterviewReportData;
  timeline: InterviewTimelineEntry[];
}

export function InterviewReportView({
  interview,
  report,
  timeline,
}: InterviewReportViewProps) {
  const progressionData = report.difficultyProgression.map((step) => ({
    label: `Q${step.questionNumber}`,
    level: DIFF_NUMERIC[step.difficulty],
    difficulty: step.difficulty,
    score: step.score ?? 0,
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
        <Button asChild variant="outline" size="sm">
          <Link href="/interviews">
            <ArrowLeft className="h-4 w-4" />
            All Interviews
          </Link>
        </Button>
        <Badge variant="success">Completed Report</Badge>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Overall Score"
          value={`${report.overallScore}/100`}
          tone={
            report.overallScore >= 75
              ? "success"
              : report.overallScore >= 50
                ? "primary"
                : "warning"
          }
          icon={<Award className="h-4 w-4" />}
          description={interview.title}
        />
        <StatCard
          label="Attempted"
          value={`${report.attemptedCount} / ${report.totalQuestions}`}
          tone="primary"
          icon={<Target className="h-4 w-4" />}
          description="Questions evaluated by AI."
        />
        <StatCard
          label="Skipped"
          value={report.skippedCount}
          tone={report.skippedCount > 0 ? "warning" : "default"}
          icon={<SkipForward className="h-4 w-4" />}
          description="Skipped questions step difficulty down."
        />
        <StatCard
          label="Duration Used"
          value={formatUptime(report.durationUsedSeconds)}
          icon={<Clock className="h-4 w-4" />}
          description={`Budget: ${interview.durationMinutes} min`}
        />
      </div>

      {/* Executive Summary */}
      <DashboardCard title="Executive Summary" description="AI synthesis based strictly on your responses.">
        <p className="text-sm leading-relaxed text-foreground">{report.executiveSummary}</p>
      </DashboardCard>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <DashboardCard
          title="Topic-wise Performance"
          description="Average evaluation score per technical domain."
        >
          <ChartContainer config={topicChartConfig} className="h-60">
            <BarChart data={report.topicPerformance} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis
                dataKey="domain"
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
              <Tooltip content={<ChartTooltipCard valueSuffix="/100" />} />
              <Bar dataKey="averageScore" name="Avg Score" fill="hsl(var(--chart-1))" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </DashboardCard>

        <DashboardCard
          title="Adaptive Difficulty Progression"
          description="1 = Beginner · 2 = Intermediate · 3 = Advanced"
        >
          <ChartContainer config={progressionChartConfig} className="h-60">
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

      {/* Rubric Dimensions + Communication */}
      <div className="grid gap-6 lg:grid-cols-2">
        <DashboardCard title="Evaluation Rubric Breakdown">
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

        <DashboardCard
          title="Communication Evaluation"
          headerAction={<MessageSquare className="h-4 w-4 text-primary" />}
        >
          <p className="text-sm leading-relaxed text-muted-foreground">
            {report.communicationEvaluation}
          </p>
        </DashboardCard>
      </div>

      {/* Strengths / Weaknesses / Recommendations */}
      <div className="grid gap-6 md:grid-cols-3">
        <DashboardCard
          title="Strong Technical Areas"
          headerAction={<CheckCircle2 className="h-4 w-4 text-success" />}
        >
          <ul className="space-y-2 text-sm text-muted-foreground">
            {report.strongAreas.length > 0 ? (
              report.strongAreas.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                  <span>{item}</span>
                </li>
              ))
            ) : (
              <li>No strong areas recorded in this session.</li>
            )}
          </ul>
        </DashboardCard>

        <DashboardCard
          title="Weak Technical Areas"
          headerAction={<AlertTriangle className="h-4 w-4 text-warning" />}
        >
          <ul className="space-y-2 text-sm text-muted-foreground">
            {report.weakAreas.length > 0 ? (
              report.weakAreas.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                  <span>{item}</span>
                </li>
              ))
            ) : (
              <li>No critical gaps detected.</li>
            )}
          </ul>
        </DashboardCard>

        <DashboardCard
          title="Recommendations"
          headerAction={<Lightbulb className="h-4 w-4 text-primary" />}
        >
          <ul className="space-y-2 text-sm text-muted-foreground">
            {report.recommendations.map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </DashboardCard>
      </div>

      {/* Transcript */}
      <DashboardCard
        title="Question-by-Question Transcript"
        description="Revisit every question, your response, and detailed AI feedback."
      >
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
                  <p className="text-xs italic text-muted-foreground">You skipped this question.</p>
                ) : answer ? (
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">
                        Your Answer
                      </p>
                      <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                        {answer.answerText}
                      </p>
                    </div>
                    {answer.evaluation ? (
                      <div className="rounded-lg border border-border bg-background p-4 space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                          AI Feedback ({answer.evaluation.overallScore}/100)
                        </p>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {answer.evaluation.feedback}
                        </p>
                        <p className="text-xs font-mono text-muted-foreground">
                          Adaptive decision: {answer.evaluation.difficultyReason}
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
