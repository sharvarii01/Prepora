"use client";

import * as React from "react";
import {
  AlertCircle,
  AlertTriangle,
  Award,
  CheckCircle2,
  FileUp,
  Info,
  RefreshCw,
  Sliders,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  AppButton,
  DashboardCard,
  EmptyState,
  LoadingState,
  PageContainer,
  PageHeader,
  StatCard,
} from "@/components/shared";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip as UITooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatTimestamp } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import {
  fetchReadinessDashboard,
  generateLearningRoadmap,
  recalculateReadinessScore,
  submitSkillSelfAssessment,
  toggleRoadmapItem,
  uploadResumePdf,
} from "@/services/readiness.service";
import type {
  CandidateTrack,
  ReadinessDashboardPayload,
  RoadmapCategory,
  SkillCategory,
} from "@/types/readiness";

const radarConfig: ChartConfig = {
  score: { label: "Score", color: "hsl(var(--chart-1))" },
};
const skillBarConfig: ChartConfig = {
  score: { label: "Skill Score", color: "hsl(var(--chart-2))" },
};
const historyConfig: ChartConfig = {
  overallScore: { label: "Readiness Score", color: "hsl(var(--chart-1))" },
};

const SKILL_LIST: Array<{ category: SkillCategory; label: string }> = [
  { category: "programming_languages", label: "Programming Languages" },
  { category: "dsa", label: "DSA" },
  { category: "dbms", label: "DBMS & SQL" },
  { category: "web_development", label: "Web Development" },
  { category: "core_cs", label: "Core CS (OS / CN)" },
  { category: "problem_solving", label: "Problem Solving" },
  { category: "communication", label: "Communication" },
  { category: "domain_specific", label: "Domain Skills" },
];

const ROADMAP_LABELS: Record<RoadmapCategory, string> = {
  technologies: "Technologies to Learn",
  projects: "Projects to Build",
  certifications: "Certifications",
  interview_topics: "Interview Topics",
  dsa_practice: "DSA Practice",
  communication: "Communication Exercises",
};

function classBadgeVariant(
  classification: string
): "success" | "accent" | "warning" | "destructive" {
  if (classification === "Placement Ready") return "success";
  if (classification === "High Potential Candidate") return "accent";
  if (classification === "Needs Improvement") return "warning";
  return "destructive";
}

function ReadinessContent() {
  const [data, setData] = React.useState<ReadinessDashboardPayload | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isRecalc, setIsRecalc] = React.useState(false);

  // Resume upload state
  const [file, setFile] = React.useState<File | null>(null);
  const [track, setTrack] = React.useState<CandidateTrack>("fresher");
  const [targetRole, setTargetRole] = React.useState("Software Engineer");
  const [isUploading, setIsUploading] = React.useState(false);

  // Self-assessment dialog state (track ONLY sliders the user actually touches)
  const [assessOpen, setAssessOpen] = React.useState(false);
  const [ratings, setRatings] = React.useState<Partial<Record<SkillCategory, number>>>({});
  const [isAssessing, setIsAssessing] = React.useState(false);

  // Roadmap state
  const [isGenRoadmap, setIsGenRoadmap] = React.useState(false);

  const load = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const payload = await fetchReadinessDashboard();
      setData(payload);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load readiness dashboard.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleRecalculate = async () => {
    setIsRecalc(true);
    try {
      await recalculateReadinessScore();
      toast.success("Readiness score recalculated from latest evidence.");
      await load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to recalculate.");
    } finally {
      setIsRecalc(false);
    }
  };

  const handleResumeUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error("Please select a PDF resume file.");
      return;
    }
    setIsUploading(true);
    try {
      await uploadResumePdf({ file, targetTrack: track, targetRole });
      setFile(null);
      toast.success("PDF resume analyzed and placement readiness updated!");
      await load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to analyze resume.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmitSelfAssessment = async () => {
    const submitted = SKILL_LIST.filter((s) => ratings[s.category] !== undefined).map((s) => ({
      category: s.category,
      score: ratings[s.category]!,
    }));
    if (submitted.length === 0) {
      toast.error("Adjust at least one skill slider before saving.");
      return;
    }

    setIsAssessing(true);
    try {
      await submitSkillSelfAssessment(submitted);
      setRatings({});
      setAssessOpen(false);
      toast.success("Skill assessment recorded & readiness recalculated.");
      await load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save assessment.");
    } finally {
      setIsAssessing(false);
    }
  };

  const handleGenerateRoadmap = async () => {
    setIsGenRoadmap(true);
    try {
      await generateLearningRoadmap({ candidateTrack: track, targetRole });
      toast.success("Personalized learning roadmap generated!");
      await load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to generate roadmap.");
    } finally {
      setIsGenRoadmap(false);
    }
  };

  const handleToggleItem = async (itemId: string, nextCompleted: boolean) => {
    if (!data?.roadmap) return;
    try {
      await toggleRoadmapItem(data.roadmap._id, itemId, nextCompleted);
      setData((prev) => {
        if (!prev) return prev;
        const exists = prev.roadmapProgress.some((p) => p.itemId === itemId);
        const nextProgress = exists
          ? prev.roadmapProgress.map((p) =>
              p.itemId === itemId ? { ...p, completed: nextCompleted } : p
            )
          : [
              ...prev.roadmapProgress,
              {
                itemId,
                completed: nextCompleted,
                notes: "",
                completedAt: nextCompleted ? new Date().toISOString() : null,
              },
            ];
        return { ...prev, roadmapProgress: nextProgress };
      });
      toast.success(nextCompleted ? "Milestone completed!" : "Marked incomplete.");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update progress.");
    }
  };

  if (isLoading) {
    return (
      <PageContainer size="wide" className="py-12 space-y-6">
        <LoadingState variant="cards" count={4} />
        <LoadingState variant="panel" />
      </PageContainer>
    );
  }

  const readiness = data?.readiness;
  const resume = data?.resume;
  const assessment = data?.assessment;
  const roadmap = data?.roadmap;
  const progressMap = new Map((data?.roadmapProgress ?? []).map((p) => [p.itemId, p.completed]));
  const completedCount = roadmap
    ? roadmap.items.filter((i) => progressMap.get(i.itemId)).length
    : 0;
  const roadmapPct =
    roadmap && roadmap.items.length > 0
      ? Math.round((completedCount / roadmap.items.length) * 100)
      : 0;

  const radarData = readiness
    ? [
        { metric: "Resume", score: readiness.criteriaScores.resumeQuality },
        { metric: "Technical", score: readiness.criteriaScores.technicalKnowledge },
        { metric: "Interviews", score: readiness.criteriaScores.interviewPerformance },
        { metric: "Problem Solving", score: readiness.criteriaScores.problemSolving },
        { metric: "Communication", score: readiness.criteriaScores.communication },
        { metric: "Relevance", score: readiness.criteriaScores.industryRelevance },
      ]
    : [];

  const historyChartData = (data?.history ?? []).map((h, i) => ({
    label: `#${i + 1}`,
    overallScore: h.overallScore,
  }));

  return (
    <PageContainer size="wide" className="space-y-8 py-10">
      <PageHeader
        eyebrow="Placement Intelligence"
        title="AI Placement Readiness Engine"
        description="Deterministic weighted readiness score combining your PDF resume analysis, skill assessments, Task 1 interviews, and Task 3 company simulations."
        badge={
          data?.ai ? (
            <Badge variant={data.ai.configured ? "success" : "warning"}>
              <Sparkles className="h-3 w-3" />
              {data.ai.configured
                ? `${data.ai.provider === "groq" ? "Groq" : "Gemini"} Ready`
                : "AI Key Missing"}
            </Badge>
          ) : null
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <AppButton
              variant="outline"
              size="sm"
              loading={isRecalc}
              loadingText="Recalculating..."
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={() => void handleRecalculate()}
            >
              Recalculate Score
            </AppButton>
          </div>
        }
      />

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error loading readiness engine</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {/* Top KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Readiness Score"
          value={readiness ? `${readiness.overallScore}/100` : "Not Calculated"}
          tone={
            !readiness
              ? "default"
              : readiness.overallScore >= (data?.config.thresholds.placementReadyMin ?? 80)
                ? "success"
                : readiness.overallScore >= (data?.config.thresholds.needsImprovementMin ?? 50)
                  ? "warning"
                  : "destructive"
          }
          icon={<Award className="h-4 w-4" />}
          badge={
            readiness ? (
              <UITooltip>
                <TooltipTrigger asChild>
                  <span className="cursor-help inline-flex">
                    <Info className="h-3.5 w-3.5 text-muted-foreground" />
                  </span>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs text-xs">
                  {readiness.methodologySummary}
                </TooltipContent>
              </UITooltip>
            ) : null
          }
          description={
            readiness
              ? `Updated ${formatTimestamp(readiness.calculatedAt)}`
              : "Click Recalculate Score or upload a resume to begin."
          }
        />

        <StatCard
          label="Classification"
          value={readiness ? readiness.classification : "Pending"}
          icon={<Target className="h-4 w-4" />}
          badge={
            readiness ? (
              <div className="flex flex-wrap gap-1.5">
                <Badge variant={classBadgeVariant(readiness.classification)}>
                  {readiness.classification}
                </Badge>
                {readiness.isHighPotential &&
                readiness.classification !== "High Potential Candidate" ? (
                  <Badge variant="accent">High Potential Candidate</Badge>
                ) : null}
              </div>
            ) : null
          }
          description={
            readiness?.classificationReason ?? "Calculated from admin-configurable thresholds."
          }
        />

        <StatCard
          label="Evidence Sources"
          value={
            readiness
              ? `${
                  (readiness.dataSources.resumeId ? 1 : 0) +
                  readiness.dataSources.interviewReportsCount +
                  readiness.dataSources.companyReportsCount
                } sources`
              : "0 sources"
          }
          icon={<FileUp className="h-4 w-4" />}
          description={
            readiness
              ? `Resume: ${readiness.dataSources.resumeId ? "Yes" : "No"} · ${readiness.dataSources.interviewReportsCount} interviews · ${readiness.dataSources.companyReportsCount} sims`
              : "Connect resume + interviews for accurate scoring."
          }
        />

        <StatCard
          label="Roadmap Progress"
          value={roadmap ? `${completedCount} / ${roadmap.items.length}` : "No Roadmap"}
          tone={roadmapPct >= 75 ? "success" : "primary"}
          icon={<TrendingUp className="h-4 w-4" />}
          description={roadmap ? `${roadmapPct}% completed` : "Generate a personalized roadmap below."}
        />
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="w-fit flex flex-wrap h-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="resume">Resume Analysis</TabsTrigger>
          <TabsTrigger value="skills">Skill Assessment</TabsTrigger>
          <TabsTrigger value="roadmap">Personalized Roadmap</TabsTrigger>
          <TabsTrigger value="history">Historical Progress</TabsTrigger>
        </TabsList>

        {/* OVERVIEW */}
        <TabsContent value="overview" className="space-y-6">
          {!readiness ? (
            <EmptyState
              icon={<Target className="h-5 w-5" />}
              title="No readiness snapshot yet"
              description="Upload your PDF resume, complete an interview or simulation, or click Recalculate Score to generate your weighted placement readiness assessment."
              action={
                <AppButton loading={isRecalc} onClick={() => void handleRecalculate()}>
                  Calculate Readiness Now
                </AppButton>
              }
            />
          ) : (
            <>
              <Alert>
                <Info className="h-4 w-4" />
                <AlertTitle>Scoring Methodology (Deterministic Weighted Formula)</AlertTitle>
                <AlertDescription className="font-mono text-xs mt-1">
                  {readiness.methodologySummary}
                </AlertDescription>
              </Alert>

              <div className="grid gap-6 lg:grid-cols-2">
                <DashboardCard
                  title="Weighted Criteria Radar"
                  description="Your current scores across all 6 placement readiness dimensions."
                >
                  <ChartContainer config={radarConfig} className="h-72">
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="hsl(var(--border))" />
                      <PolarAngleAxis
                        dataKey="metric"
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                      />
                      <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                      <Tooltip content={<ChartTooltipCard valueSuffix="/100" />} />
                      <Radar
                        name="Score"
                        dataKey="score"
                        stroke="hsl(var(--chart-1))"
                        fill="hsl(var(--chart-1))"
                        fillOpacity={0.28}
                      />
                    </RadarChart>
                  </ChartContainer>
                </DashboardCard>

                <DashboardCard
                  title="Skill Category Breakdown"
                  description="Aggregated from real interview reports, simulations, resume, and self-checks."
                >
                  {assessment ? (
                    <ChartContainer config={skillBarConfig} className="h-72">
                      <BarChart
                        data={assessment.skills.map((s) => ({
                          name: s.label.split(" ")[0],
                          score: s.score,
                        }))}
                        margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                      >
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
                        <Tooltip content={<ChartTooltipCard valueSuffix="/100" />} />
                        <Bar dataKey="score" name="Score" fill="hsl(var(--chart-2))" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ChartContainer>
                  ) : null}
                </DashboardCard>
              </div>

              <div className="grid gap-6 md:grid-cols-3">
                <DashboardCard title="Strengths" headerAction={<CheckCircle2 className="h-4 w-4 text-success" />}>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    {readiness.strengths.length > 0 ? (
                      readiness.strengths.map((s, i) => <li key={i}>• {s}</li>)
                    ) : (
                      <li>Complete assessments or upload a resume to surface strengths.</li>
                    )}
                  </ul>
                </DashboardCard>
                <DashboardCard title="Weaknesses" headerAction={<AlertTriangle className="h-4 w-4 text-warning" />}>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    {readiness.weaknesses.length > 0 ? (
                      readiness.weaknesses.map((w, i) => <li key={i}>• {w}</li>)
                    ) : (
                      <li>No major weaknesses flagged.</li>
                    )}
                  </ul>
                </DashboardCard>
                <DashboardCard title="Recommended Next Steps" headerAction={<TrendingUp className="h-4 w-4 text-primary" />}>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    {readiness.recommendedNextSteps.map((step, i) => (
                      <li key={i}>• {step}</li>
                    ))}
                  </ul>
                </DashboardCard>
              </div>
            </>
          )}
        </TabsContent>

        {/* RESUME ANALYSIS */}
        <TabsContent value="resume" className="space-y-6">
          <DashboardCard
            title="Upload PDF Resume for AI Analysis"
            description="Secure in-memory PDF extraction (max 5 MB, text-based PDFs only). Automatically updates your readiness score."
          >
            <form onSubmit={(e) => void handleResumeUpload(e)} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="resume-pdf">Resume PDF</Label>
                <Input
                  id="resume-pdf"
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <div className="space-y-2">
                <Label>Candidate Track</Label>
                <Select value={track} onValueChange={(v) => setTrack(v as CandidateTrack)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fresher">Fresher</SelectItem>
                    <SelectItem value="internship">Internship Seeker</SelectItem>
                    <SelectItem value="experienced">Experienced</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="resume-role">Target Role</Label>
                <Input
                  id="resume-role"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="Software Engineer"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <AppButton
                  type="submit"
                  loading={isUploading}
                  loadingText="Extracting & analyzing PDF..."
                  leftIcon={<FileUp className="h-4 w-4" />}
                >
                  Analyze Resume
                </AppButton>
              </div>
            </form>
          </DashboardCard>

          {resume ? (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <StatCard label="Resume Quality" value={`${resume.scores.resumeQuality}/100`} tone="primary" />
                <StatCard label="Industry Relevance" value={`${resume.scores.industryRelevance}/100`} tone="success" />
                <StatCard label="ATS Clarity" value={`${resume.scores.atsClarity}/100`} description={`${resume.originalFileName} · ${resume.pageCount}p`} />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <DashboardCard title="Extracted Resume Data">
                  <div className="space-y-4 text-sm">
                    {[
                      ["Education", resume.extracted.education],
                      ["Technical Skills", resume.extracted.technicalSkills],
                      ["Projects", resume.extracted.projects],
                      ["Internships", resume.extracted.internships],
                      ["Work Experience", resume.extracted.workExperience],
                      ["Certifications", resume.extracted.certifications],
                      ["Achievements", resume.extracted.achievements],
                    ].map(([title, list]) => (
                      <div key={String(title)} className="space-y-1.5">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {title}
                        </p>
                        {(list as string[]).length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {(list as string[]).map((item, idx) => (
                              <Badge key={idx} variant="secondary" className="text-xs font-normal whitespace-normal">
                                {item}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs italic text-muted-foreground">None detected</p>
                        )}
                      </div>
                    ))}
                  </div>
                </DashboardCard>

                <DashboardCard title="Gaps & Improvement Insights">
                  <div className="space-y-4 text-sm">
                    <p className="text-muted-foreground leading-relaxed">
                      {resume.insights.industryRelevanceSummary}
                    </p>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-warning-foreground dark:text-warning mb-1.5">
                        Missing Skills
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {resume.insights.missingSkills.map((s, i) => (
                          <Badge key={i} variant="warning">{s}</Badge>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-destructive mb-1.5">
                        Resume Weaknesses
                      </p>
                      <ul className="space-y-1 text-xs text-muted-foreground">
                        {resume.insights.weaknesses.map((w, i) => <li key={i}>• {w}</li>)}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary mb-1.5">
                        Improvement Opportunities
                      </p>
                      <ul className="space-y-1 text-xs text-muted-foreground">
                        {resume.insights.improvementOpportunities.map((o, i) => <li key={i}>• {o}</li>)}
                      </ul>
                    </div>
                  </div>
                </DashboardCard>
              </div>
            </div>
          ) : null}
        </TabsContent>

        {/* SKILL ASSESSMENT */}
        <TabsContent value="skills" className="space-y-6">
          <DashboardCard
            title="Evaluated Skill Matrix"
            description="Combines real evidence from Task 1 interviews, Task 3 simulations, resume analysis, and optional baseline self-checks."
            headerAction={
              <Dialog open={assessOpen} onOpenChange={setAssessOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Sliders className="h-4 w-4" />
                    Self-Check Baseline
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Skill Self-Assessment Baseline</DialogTitle>
                    <DialogDescription>
                      Provides an initial baseline when interview evidence is missing. Evaluated
                      interview/simulation scores always carry higher weight (75%+).
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-2">
                    {SKILL_LIST.map((s) => {
                      const touchedValue = ratings[s.category];
                      return (
                        <div key={s.category} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <Label>{s.label}</Label>
                            <span className="font-mono text-muted-foreground">
                              {touchedValue !== undefined ? `${touchedValue}/100` : "Not rated"}
                            </span>
                          </div>
                          <Slider
                            value={[touchedValue ?? 50]}
                            onValueChange={([v]) =>
                              setRatings((prev) => ({ ...prev, [s.category]: v }))
                            }
                            max={100}
                            step={5}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setAssessOpen(false)}>
                      Cancel
                    </Button>
                    <AppButton
                      loading={isAssessing}
                      loadingText="Saving..."
                      onClick={() => void handleSubmitSelfAssessment()}
                    >
                      Save &amp; Recalculate
                    </AppButton>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            }
            contentClassName="p-0"
          >
            {assessment ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Skill Area</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead className="hidden sm:table-cell">Evidence Source</TableHead>
                    <TableHead className="text-right">Signals</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assessment.skills.map((s) => (
                    <TableRow key={s.category}>
                      <TableCell className="font-medium text-sm">{s.label}</TableCell>
                      <TableCell className="w-56">
                        <div className="flex items-center gap-3">
                          <Progress value={s.score} className="flex-1" />
                          <span className="font-mono text-xs w-10 text-right">{s.score}</span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Badge variant="outline" className="capitalize text-[11px]">
                          {s.source.replace("_", " ")}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-muted-foreground">
                        {s.evidenceCount}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="p-6">
                <EmptyState
                  title="No skill assessment yet"
                  description="Run Recalculate Score or submit a self-check baseline."
                />
              </div>
            )}
          </DashboardCard>
        </TabsContent>

        {/* PERSONALIZED ROADMAP */}
        <TabsContent value="roadmap" className="space-y-6">
          <DashboardCard
            title="Generate Personalized Learning Roadmap"
            description="Tailored AI roadmap addressing your exact missing skills and weakest evaluation areas."
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="space-y-2 sm:w-52">
                <Label>Track</Label>
                <Select value={track} onValueChange={(v) => setTrack(v as CandidateTrack)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fresher">Fresher</SelectItem>
                    <SelectItem value="internship">Internship Seeker</SelectItem>
                    <SelectItem value="experienced">Experienced</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 flex-1">
                <Label>Target Role</Label>
                <Input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} />
              </div>
              <AppButton
                loading={isGenRoadmap}
                loadingText="Generating..."
                leftIcon={<Sparkles className="h-4 w-4" />}
                onClick={() => void handleGenerateRoadmap()}
              >
                {roadmap ? "Regenerate Roadmap" : "Generate Roadmap"}
              </AppButton>
            </div>
          </DashboardCard>

          {roadmap ? (
            <DashboardCard
              title={`${roadmap.targetRole} Roadmap (${roadmap.candidateTrack})`}
              description={roadmap.summary}
              headerAction={
                <div className="flex flex-wrap items-center gap-2">
                  {roadmap.isOutdated ? (
                    <Badge variant="warning">Outdated</Badge>
                  ) : null}
                  <Badge variant="accent">
                    {completedCount}/{roadmap.items.length} done ({roadmapPct}%)
                  </Badge>
                </div>
              }
            >
              {roadmap.isOutdated ? (
                <Alert variant="warning" className="mb-4">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Roadmap may be outdated</AlertTitle>
                  <AlertDescription>
                    {roadmap.outdatedReason ??
                      "Your weak areas changed since this roadmap was generated. Click Regenerate Roadmap for updated guidance."}
                  </AlertDescription>
                </Alert>
              ) : null}
              <Progress value={roadmapPct} className="mb-5" />
              <Accordion type="multiple" defaultValue={roadmap.items.slice(0, 1).map((i) => i.category)} className="w-full">
                {Array.from(new Set(roadmap.items.map((i) => i.category))).map((category) => {
                  const catItems = roadmap.items.filter((i) => i.category === category);
                  return (
                    <AccordionItem key={category} value={category}>
                      <AccordionTrigger className="hover:no-underline">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{ROADMAP_LABELS[category]}</span>
                          <Badge variant="secondary" className="text-[11px]">
                            {catItems.length}
                          </Badge>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="space-y-3 pt-1">
                        {catItems.map((item) => {
                          const done = Boolean(progressMap.get(item.itemId));
                          return (
                            <Label
                              key={item.itemId}
                              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 font-normal leading-normal transition-colors ${
                                done ? "border-success/30 bg-success/5" : "border-border bg-background hover:bg-muted/40"
                              }`}
                            >
                              <Checkbox
                                checked={done}
                                onCheckedChange={(c) => void handleToggleItem(item.itemId, c === true)}
                                className="mt-0.5"
                              />
                              <div className="space-y-1 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className={`text-sm font-medium ${done ? "line-through text-muted-foreground" : "text-foreground"}`}>
                                    {item.title}
                                  </span>
                                  <Badge variant={item.priority === "high" ? "destructive" : item.priority === "medium" ? "warning" : "secondary"} className="capitalize text-[10px]">
                                    {item.priority}
                                  </Badge>
                                  <span className="font-mono text-[11px] text-muted-foreground">
                                    ~{item.estimatedHours}h · {item.targetSkill}
                                  </span>
                                </div>
                                <p className="text-xs text-muted-foreground leading-relaxed">
                                  {item.description}
                                </p>
                              </div>
                            </Label>
                          );
                        })}
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            </DashboardCard>
          ) : null}
        </TabsContent>

        {/* HISTORICAL PROGRESS */}
        <TabsContent value="history" className="space-y-6">
          {historyChartData.length > 0 ? (
            <DashboardCard title="Readiness Score Trend" description="Historical progression recorded across recalculations, resumes, and roadmap milestones.">
              <ChartContainer config={historyConfig} className="h-60">
                <LineChart data={historyChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltipCard valueSuffix="/100" />} />
                  <Line type="monotone" dataKey="overallScore" name="Readiness" stroke="hsl(var(--chart-1))" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ChartContainer>
            </DashboardCard>
          ) : null}

          <DashboardCard title="Snapshot History" contentClassName="p-0">
            {(data?.history ?? []).length === 0 ? (
              <div className="p-6">
                <EmptyState title="No history yet" description="Recalculate your score or upload a resume to start tracking progress." />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Score</TableHead>
                    <TableHead>Classification</TableHead>
                    <TableHead className="hidden sm:table-cell">Trigger</TableHead>
                    <TableHead className="hidden md:table-cell">Roadmap Done</TableHead>
                    <TableHead className="text-right">Recorded</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data!.history.slice().reverse().map((h) => (
                    <TableRow key={h._id}>
                      <TableCell className="font-mono font-semibold">{h.overallScore}/100</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant={classBadgeVariant(h.classification)}>{h.classification}</Badge>
                          {h.isHighPotential && h.classification !== "High Potential Candidate" ? (
                            <Badge variant="accent">High Potential</Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-xs text-muted-foreground capitalize">
                        {h.trigger.replaceAll("_", " ")}
                      </TableCell>
                      <TableCell className="hidden md:table-cell font-mono text-xs">
                        {h.completedRoadmapItems}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-muted-foreground">
                        {formatTimestamp(h.recordedAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DashboardCard>
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}

export default function ReadinessPage() {
  return (
    <ProtectedRoute requiredPermissions={["readiness:track"]}>
      <ReadinessContent />
    </ProtectedRoute>
  );
}
