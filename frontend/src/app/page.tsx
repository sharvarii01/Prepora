"use client";

import Link from "next/link";
import {
  ArrowRight,
  BrainCircuit,
  Building2,
  KeyRound,
  Shield,
  ShieldCheck,
  Target,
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
    title: "Adaptive Interviews",
    description:
      "Dynamic technical interviews that adjust difficulty and ask contextual follow-ups from your answers.",
    icon: BrainCircuit,
  },
  {
    title: "Placement Readiness",
    description:
      "PDF resume analysis, weighted skill scores, classifications, and personalized learning roadmaps.",
    icon: Target,
  },
  {
    title: "AI Recruiter Simulator",
    description:
      "Company-specific interview simulations covering technical, DSA, system design, project, and HR rounds.",
    icon: Building2,
  },
  {
    title: "Peer Challenge Arena",
    description:
      "Daily and weekly AI-generated challenges with performance scoring, streaks, badges, and leaderboards.",
    icon: Trophy,
  },
  {
    title: "Enterprise Authentication",
    description:
      "Email verification, HTTP-only sessions, account lockout, password policies, and security alerts.",
    icon: ShieldCheck,
  },
  {
    title: "Role-Based Access",
    description:
      "Centralized permissions, custom roles, mentor-student scoping, and full audit logging.",
    icon: KeyRound,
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
    description: "Review assigned students, inspect interview reports, and share targeted feedback.",
    icon: Users,
  },
  {
    title: "Administrator",
    description: "Manage users, roles, permissions, readiness weights, and platform activity.",
    icon: Shield,
  },
] as const;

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
      {/* Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <BrandLogo href="/" />

          <div className="flex items-center gap-2 sm:gap-3">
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
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 pb-20 pt-20 text-center sm:px-6 sm:pb-24 sm:pt-28 lg:px-8">
          <Badge
            variant="secondary"
            className="mb-6 rounded-full border border-border/80 bg-card px-3.5 py-1 text-xs font-medium text-muted-foreground"
          >
            AI-Powered Career Preparation
          </Badge>

          <h1 className="mx-auto max-w-3xl font-display text-4xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Prepare smarter.
            <br />
            Land your next role.
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Adaptive AI interviews, placement readiness scoring, company simulations, and peer
            challenges in one calm workspace.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {!isLoading && isAuthenticated ? (
              <Button asChild size="lg" className="w-full px-8 sm:w-auto">
                <Link href={workspaceHref}>
                  Go to Workspace
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild size="lg" className="w-full px-8 sm:w-auto">
                  <Link href="/register">
                    Get started
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="w-full px-8 sm:w-auto">
                  <Link href="/login">Sign in</Link>
                </Button>
              </>
            )}
          </div>
        </section>

        {/* Modules Section */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 lg:px-8">
          <Separator className="mb-16" />

          <div className="mx-auto mb-12 max-w-xl text-center">
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Everything you need to prepare
            </h2>
            <p className="mt-2.5 text-sm text-muted-foreground sm:text-base">
              Six connected modules designed to take you from practice to placement.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <Card
                  key={mod.title}
                  className="border-border/80 bg-card shadow-sm transition-colors hover:border-border"
                >
                  <CardContent className="space-y-3 p-6">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="font-display text-base font-semibold text-foreground">
                      {mod.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {mod.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Roles Section */}
        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
          <Separator className="mb-16" />

          <div className="mx-auto mb-10 max-w-lg text-center">
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Built for every role
            </h2>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            {ROLES.map((role) => {
              const Icon = role.icon;
              return (
                <div key={role.title} className="flex flex-col items-center text-center">
                  <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-foreground">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-sm font-semibold text-foreground">
                    {role.title}
                  </h3>
                  <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-muted-foreground">
                    {role.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-border/80 bg-card/50">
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
