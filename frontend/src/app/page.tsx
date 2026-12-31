"use client";

import Link from "next/link";
import {
  ArrowRight,
  BrainCircuit,
  Building2,
  CheckCircle2,
  FileText,
  KeyRound,
  Shield,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import { BrandLogo } from "@/components/common/brand-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { BRAND } from "@/constants/app";
import { useAuth } from "@/context/auth-context";

const MODULES = [
  {
    index: "01",
    title: "Adaptive Interviews",
    description:
      "Dynamic technical interviews that adjust difficulty and ask contextual follow-ups based on your answers.",
    icon: BrainCircuit,
    tone: "bg-primary/10 text-primary",
  },
  {
    index: "02",
    title: "Placement Readiness",
    description:
      "PDF resume diagnostics, weighted skill assessments, classifications, and personalized learning roadmaps.",
    icon: Target,
    tone: "bg-accent/10 text-accent",
  },
  {
    index: "03",
    title: "AI Recruiter Simulator",
    description:
      "Company-specific interview simulations covering technical, DSA, system design, project, and HR rounds.",
    icon: Building2,
    tone: "bg-primary/10 text-primary",
  },
  {
    index: "04",
    title: "Peer Challenge Arena",
    description:
      "Daily and weekly AI-generated challenges with scored feedback, streaks, badges, and leaderboards.",
    icon: Trophy,
    tone: "bg-accent/10 text-accent",
  },
  {
    index: "05",
    title: "Enterprise Authentication",
    description:
      "Email verification, HTTP-only sessions, account lockout, password policies, and security alerts.",
    icon: ShieldCheck,
    tone: "bg-primary/10 text-primary",
  },
  {
    index: "06",
    title: "Role-Based Access",
    description:
      "Centralized permissions, custom roles, mentor-student scoping, and full administrative audit logs.",
    icon: KeyRound,
    tone: "bg-accent/10 text-accent",
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Upload & diagnose",
    description: "Upload your resume PDF, pick your target role, and establish your baseline.",
    icon: FileText,
  },
  {
    step: "02",
    title: "Practice adaptively",
    description: "Take AI technical interviews, company simulations, and daily arena challenges.",
    icon: BrainCircuit,
  },
  {
    step: "03",
    title: "Track & improve",
    description: "Follow your tailored roadmap, review reports, and watch your readiness grow.",
    icon: TrendingUp,
  },
] as const;

const ROLES = [
  {
    title: "Student",
    description: "Practice interviews, analyze resumes, track readiness, and compete in challenges.",
    icon: UserCheck,
  },
  {
    title: "Mentor",
    description: "Review assigned students, inspect interview reports, and give targeted feedback.",
    icon: Users,
  },
  {
    title: "Administrator",
    description: "Manage users, roles, permissions, readiness weights, and platform activity.",
    icon: Shield,
  },
] as const;

const COMPANY_TAGS = ["Google", "Amazon", "Microsoft", "TCS", "Infosys", "Startups"] as const;

export default function LandingPage() {
  const { isAuthenticated, isLoading, hasPermission } = useAuth();

  const workspaceHref = hasPermission("dashboard:admin")
    ? "/admin"
    : hasPermission("dashboard:mentor")
      ? "/mentor"
      : hasPermission("dashboard:student")
        ? "/dashboard"
        : "/security";

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <BrandLogo href="/" />

          <nav className="hidden items-center gap-1 md:flex" aria-label="Landing navigation">
            <Button asChild variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
              <Link href="#modules">Modules</Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
              <Link href="#how-it-works">How it works</Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
              <Link href="#roles">Roles</Link>
            </Button>
          </nav>

          <div className="flex items-center gap-2">
            {!isLoading && isAuthenticated ? (
              <Button asChild size="sm">
                <Link href={workspaceHref}>
                  Open Workspace
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/register">Get started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section with Subtle Grid + Soft Ambient Tint + Workspace Preview */}
        <section className="relative overflow-hidden border-b border-border/60">
          <div aria-hidden="true" className="bg-grid-subtle pointer-events-none absolute inset-0 opacity-60" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 left-1/2 h-[30rem] w-[62rem] -translate-x-1/2 rounded-full bg-gradient-to-tr from-primary/12 via-accent/8 to-transparent blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/40 via-background/70 to-background"
          />

          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 sm:pb-24 sm:pt-20 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14 lg:px-8">
            {/* Left Copy */}
            <div className="space-y-6">
              <Badge
                variant="outline"
                className="gap-1.5 rounded-full border-primary/25 bg-card/90 px-3 py-1 text-xs font-medium text-primary shadow-sm"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                AI-Powered Interview &amp; Placement Platform
              </Badge>

              <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[3.4rem]">
                Prepare smarter.{" "}
                <span className="brand-gradient-text block">Land your next role.</span>
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
                One structured workspace for adaptive AI interviews, resume readiness scoring,
                company-specific simulations, and competitive peer challenges.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                {!isLoading && isAuthenticated ? (
                  <Button asChild size="lg" className="px-7 shadow-sm">
                    <Link href={workspaceHref}>
                      Open Workspace
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild size="lg" className="px-7 shadow-sm">
                      <Link href="/register">
                        Start preparing
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="lg" className="bg-card/80 px-7">
                      <Link href="/login">Sign in</Link>
                    </Button>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Adaptive difficulty
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Resume gap analysis
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Role-based security
                </span>
              </div>
            </div>

            {/* Right Visual Product Architecture Card */}
            <Card className="border-border/90 bg-card/95 shadow-elevated backdrop-blur-sm">
              <div className="flex items-center justify-between border-b border-border/80 bg-muted/40 px-4 py-2.5">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-border" />
                  <span className="h-2.5 w-2.5 rounded-full bg-border" />
                  <span className="h-2.5 w-2.5 rounded-full bg-border" />
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  prepora / workspace
                </span>
                <Badge variant="success" className="px-2 py-0 text-[10px]">
                  6 Modules
                </Badge>
              </div>

              <CardContent className="space-y-3.5 p-5">
                {/* Preview Block 1: Adaptive Interview Flow */}
                <div className="rounded-xl border border-border/80 bg-background p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <BrainCircuit className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-foreground">Adaptive AI Engine</p>
                        <p className="text-[11px] text-muted-foreground">
                          Contextual follow-ups &amp; dynamic scoring
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary" className="text-[10px] font-medium">
                      Beginner
                    </Badge>
                    <ArrowRight className="h-3 w-3 text-muted-foreground/60" aria-hidden="true" />
                    <Badge variant="outline" className="border-primary/30 bg-primary/5 text-[10px] font-medium text-primary">
                      Intermediate
                    </Badge>
                    <ArrowRight className="h-3 w-3 text-muted-foreground/60" aria-hidden="true" />
                    <Badge variant="accent" className="text-[10px] font-medium">
                      Advanced
                    </Badge>
                  </div>
                </div>

                {/* Preview Block 2: Placement Readiness Weights */}
                <div className="rounded-xl border border-border/80 bg-background p-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent">
                      <Target className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        Placement Readiness Engine
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Combines resume, interviews &amp; skill checks
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <div className="rounded-lg border border-border/70 bg-card px-2.5 py-2 text-center">
                      <p className="text-[10px] text-muted-foreground">Resume</p>
                      <p className="text-xs font-semibold text-foreground">PDF Audit</p>
                    </div>
                    <div className="rounded-lg border border-border/70 bg-card px-2.5 py-2 text-center">
                      <p className="text-[10px] text-muted-foreground">Skills</p>
                      <p className="text-xs font-semibold text-foreground">Weighted</p>
                    </div>
                    <div className="rounded-lg border border-border/70 bg-card px-2.5 py-2 text-center">
                      <p className="text-[10px] text-muted-foreground">Plan</p>
                      <p className="text-xs font-semibold text-foreground">Roadmap</p>
                    </div>
                  </div>
                </div>

                {/* Preview Block 3: Recruiter Simulator Profiles */}
                <div className="rounded-xl border border-border/80 bg-background p-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Building2 className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        AI Recruiter Simulator
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Configurable company interview profiles
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {COMPANY_TAGS.map((company) => (
                      <Badge
                        key={company}
                        variant="secondary"
                        className="rounded-md px-2 py-0.5 text-[10px] font-medium"
                      >
                        {company}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Modules Section */}
        <section id="modules" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6 lg:px-8">
          <div className="mb-12 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                Platform Modules
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Six connected modules, one system
              </h2>
            </div>
            <p className="max-w-md text-sm text-muted-foreground">
              Every interview, simulation, resume scan, and challenge feeds into a single unified
              preparation platform.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <Card
                  key={mod.title}
                  className="group border-border/80 bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-elevated"
                >
                  <CardContent className="space-y-4 p-6">
                    <div className="flex items-center justify-between">
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${mod.tone}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs font-medium text-muted-foreground/70">
                        {mod.index}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-display text-base font-semibold text-foreground">
                        {mod.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {mod.description}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="scroll-mt-20 border-y border-border/70 bg-muted/35"
        >
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
            <div className="mx-auto mb-12 max-w-xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                Workflow
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                From resume upload to interview ready
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.step} className="border-border/80 bg-card shadow-sm">
                    <CardContent className="space-y-3 p-6">
                      <div className="flex items-center justify-between">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-foreground">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          Step {item.step}
                        </Badge>
                      </div>
                      <h3 className="font-display text-base font-semibold text-foreground">
                        {item.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Roles */}
        <section id="roles" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
              Access Control
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Built for every role
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {ROLES.map((role) => {
              const Icon = role.icon;
              return (
                <Card key={role.title} className="border-border/80 bg-card shadow-sm">
                  <CardContent className="flex flex-col items-start gap-3 p-6">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="font-display text-base font-semibold text-foreground">
                      {role.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {role.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Final CTA Banner */}
          <Separator className="my-16" />
          <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-primary/[0.06] via-card to-accent/[0.06] shadow-sm">
            <CardContent className="flex flex-col items-center justify-between gap-6 p-8 text-center sm:p-10 md:flex-row md:text-left">
              <div className="space-y-1.5">
                <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
                  Ready to start preparing?
                </h2>
                <p className="text-sm text-muted-foreground sm:text-base">
                  Create your free account and run your first adaptive interview or resume audit.
                </p>
              </div>
              <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row">
                <Button asChild size="lg" className="px-7">
                  <Link href={isAuthenticated ? workspaceHref : "/register"}>
                    {isAuthenticated ? "Open Workspace" : "Create account"}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                {!isAuthenticated ? (
                  <Button asChild variant="outline" size="lg" className="bg-card px-7">
                    <Link href="/login">Sign in</Link>
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/80 bg-card/60">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <div>
            <p className="font-display text-sm font-bold tracking-[0.06em] text-foreground">
              {BRAND.name}
            </p>
            <p className="text-xs text-muted-foreground">{BRAND.tagline}</p>
          </div>
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} {BRAND.name}. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
