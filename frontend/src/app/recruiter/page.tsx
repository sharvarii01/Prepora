"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  History,
  Info,
  Play,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  AppButton,
  DashboardCard,
  LoadingState,
  PageContainer,
  PageHeader,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ApiClientError } from "@/services/api";
import { createRecruiterSession, fetchRecruiterCatalog } from "@/services/recruiter.service";
import type { InterviewDifficulty } from "@/types/interview";
import type {
  CompanyCategory,
  CompanyProfileItem,
  ExperienceLevel,
  InterviewRoundType,
  RecruiterCatalog,
} from "@/types/recruiter";

const CATEGORY_LABEL: Record<CompanyCategory, string> = {
  product: "Product-Based",
  service: "Service-Based",
  startup: "Startup",
};

function RecruiterHubContent() {
  const router = useRouter();
  const [catalog, setCatalog] = React.useState<RecruiterCatalog | null>(null);
  const [categoryFilter, setCategoryFilter] = React.useState<"all" | CompanyCategory>("all");
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Configuration Dialog state
  const [activeCompany, setActiveCompany] = React.useState<CompanyProfileItem | null>(null);
  const [targetRole, setTargetRole] = React.useState("Software Engineer");
  const [experienceLevel, setExperienceLevel] = React.useState<ExperienceLevel>("fresher");
  const [difficulty, setDifficulty] = React.useState<InterviewDifficulty>("intermediate");
  const [durationMinutes, setDurationMinutes] = React.useState("30");
  const [questionsPerRound, setQuestionsPerRound] = React.useState("2");
  const [selectedRounds, setSelectedRounds] = React.useState<InterviewRoundType[]>([]);
  const [isStarting, setIsStarting] = React.useState(false);

  React.useEffect(() => {
    fetchRecruiterCatalog()
      .then((data) => setCatalog(data))
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : "Failed to load company profiles.")
      )
      .finally(() => setIsLoading(false));
  }, []);

  const openConfigure = (company: CompanyProfileItem) => {
    setActiveCompany(company);
    setTargetRole(company.supportedRoles[0] ?? "Software Engineer");
    setDifficulty(company.styleGuide.difficultyBias);
    setSelectedRounds(company.defaultRounds);
    setQuestionsPerRound("2");
    setDurationMinutes("30");
  };

  const toggleRound = (round: InterviewRoundType) => {
    setSelectedRounds((prev) => {
      if (prev.includes(round)) {
        if (prev.length === 1) return prev;
        return prev.filter((r) => r !== round);
      }
      return [...prev, round];
    });
  };

  const handleStartSimulation = async () => {
    if (!activeCompany) return;
    if (selectedRounds.length === 0) {
      toast.error("Select at least one interview round.");
      return;
    }

    setIsStarting(true);
    try {
      const res = await createRecruiterSession({
        companySlug: activeCompany.slug,
        targetRole,
        experienceLevel,
        difficulty,
        durationMinutes: Number(durationMinutes),
        selectedRounds,
        questionsPerRound: Number(questionsPerRound),
      });
      toast.success(`${res.company.name} simulation started!`);
      setActiveCompany(null);
      router.push(`/recruiter/${res.session.id}`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to start simulation.");
    } finally {
      setIsStarting(false);
    }
  };

  const visibleCompanies = (catalog?.companies ?? []).filter((c) =>
    categoryFilter === "all" ? true : c.category === categoryFilter
  );

  const totalPreviewQuestions = selectedRounds.length * Number(questionsPerRound);

  return (
    <PageContainer size="wide" className="space-y-8 py-10">
      <PageHeader
        eyebrow="AI Recruiter Simulator"
        title="Company Interview Simulations"
        description="Experience realistic, configurable multi-round simulations tailored to company styles, target roles, and experience levels."
        badge={
          catalog ? (
            <Badge variant={catalog.ai.configured ? "success" : "warning"}>
              <Sparkles className="h-3 w-3" />
              {catalog.ai.configured
                ? `${catalog.ai.provider === "groq" ? "Groq" : "Gemini"} Ready (${catalog.ai.model})`
                : "AI Key Not Configured"}
            </Badge>
          ) : null
        }
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/recruiter/history">
              <History className="h-4 w-4" />
              Simulation History
            </Link>
          </Button>
        }
      />

      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>Configurable Simulation Profiles</AlertTitle>
        <AlertDescription>
          These profiles model general product-based, service-based, and startup interview styles
          for practice. They do not represent confidential or official hiring processes of any
          company.
        </AlertDescription>
      </Alert>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Unable to load profiles</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <Tabs
        value={categoryFilter}
        onValueChange={(v) => setCategoryFilter(v as "all" | CompanyCategory)}
      >
        <TabsList className="w-fit flex flex-wrap h-auto">
          <TabsTrigger value="all">All Companies</TabsTrigger>
          <TabsTrigger value="product">Product-Based</TabsTrigger>
          <TabsTrigger value="service">Service-Based</TabsTrigger>
          <TabsTrigger value="startup">Startups</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <LoadingState variant="cards" count={8} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {visibleCompanies.map((company) => (
            <DashboardCard
              key={company.id}
              className="h-full transition-all hover:shadow-elevated hover:border-primary/40"
              contentClassName="flex flex-col justify-between gap-4"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <Avatar className="h-11 w-11 rounded-xl border-0">
                    <AvatarFallback
                      className="rounded-xl text-sm font-bold text-white"
                      style={{ backgroundColor: company.brandAccent }}
                    >
                      {company.shortCode}
                    </AvatarFallback>
                  </Avatar>
                  <Badge variant="outline" className="text-[11px]">
                    {CATEGORY_LABEL[company.category]}
                  </Badge>
                </div>

                <div className="space-y-1">
                  <h2 className="font-display text-base font-bold text-foreground">
                    {company.name}
                  </h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {company.tagline}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {company.styleGuide.emphasisAreas.slice(0, 3).map((area) => (
                    <Badge key={area} variant="secondary" className="text-[10px] font-medium">
                      {area}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-border">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="cursor-help underline decoration-dotted">
                        {company.defaultRounds.length} default rounds
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      {company.defaultRounds
                        .map((r) => catalog?.rounds.find((x) => x.type === r)?.label ?? r)
                        .join(" → ")}
                    </TooltipContent>
                  </Tooltip>
                  <span className="font-mono capitalize">{company.styleGuide.difficultyBias}</span>
                </div>

                <Button
                  className="w-full"
                  size="sm"
                  disabled={catalog !== null && !catalog.ai.configured}
                  onClick={() => openConfigure(company)}
                >
                  Configure &amp; Start
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </DashboardCard>
          ))}
        </div>
      )}

      {/* Configuration Dialog */}
      <Dialog open={Boolean(activeCompany)} onOpenChange={(open) => !open && setActiveCompany(null)}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          {activeCompany ? (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10 rounded-lg border-0">
                    <AvatarFallback
                      className="rounded-lg text-xs font-bold text-white"
                      style={{ backgroundColor: activeCompany.brandAccent }}
                    >
                      {activeCompany.shortCode}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <DialogTitle>{activeCompany.name} Simulation</DialogTitle>
                    <DialogDescription className="mt-0.5">
                      {activeCompany.description}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-5 py-2">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Target Role</Label>
                    <Select value={targetRole} onValueChange={setTargetRole}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(catalog?.supportedRoles ?? []).map((role) => (
                          <SelectItem key={role} value={role}>
                            {role}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Experience Level</Label>
                    <Select
                      value={experienceLevel}
                      onValueChange={(v) => setExperienceLevel(v as ExperienceLevel)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fresher">Fresher (0–1 yr)</SelectItem>
                        <SelectItem value="junior">Junior (1–3 yrs)</SelectItem>
                        <SelectItem value="mid">Mid-Level (3–5 yrs)</SelectItem>
                        <SelectItem value="senior">Senior (5+ yrs)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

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
                        <SelectItem value="15">15 minutes</SelectItem>
                        <SelectItem value="30">30 minutes</SelectItem>
                        <SelectItem value="45">45 minutes</SelectItem>
                        <SelectItem value="60">60 minutes</SelectItem>
                        <SelectItem value="90">90 minutes</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Interview Rounds ({selectedRounds.length} selected)</Label>
                    <Select value={questionsPerRound} onValueChange={setQuestionsPerRound}>
                      <SelectTrigger className="h-8 w-36 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 Q / round</SelectItem>
                        <SelectItem value="2">2 Qs / round</SelectItem>
                        <SelectItem value="3">3 Qs / round</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {(catalog?.rounds ?? []).map((round) => {
                      const active = selectedRounds.includes(round.type);
                      return (
                        <Button
                          key={round.type}
                          type="button"
                          variant="outline"
                          onClick={() => toggleRound(round.type)}
                          aria-pressed={active}
                          className={`h-auto w-full justify-between rounded-lg px-3 py-2.5 text-xs font-medium ${
                            active
                              ? "border-primary bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                              : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
                          }`}
                        >
                          <span>{round.label}</span>
                          {active ? <Check className="h-3.5 w-3.5" /> : null}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-primary" />
                    Benchmark: {activeCompany.performanceStandards.passingThreshold}% pass ·{" "}
                    {activeCompany.performanceStandards.strongThreshold}% strong
                  </span>
                  <span className="font-mono font-semibold text-foreground">
                    {totalPreviewQuestions} total Qs
                  </span>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setActiveCompany(null)}>
                  Cancel
                </Button>
                <AppButton
                  loading={isStarting}
                  loadingText="Starting simulation..."
                  leftIcon={<Play className="h-4 w-4" />}
                  onClick={() => void handleStartSimulation()}
                >
                  Start Simulation
                </AppButton>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}

export default function RecruiterPage() {
  return (
    <ProtectedRoute requiredPermissions={["simulation:access"]}>
      <RecruiterHubContent />
    </ProtectedRoute>
  );
}
