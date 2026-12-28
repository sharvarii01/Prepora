"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  BrainCircuit,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  MailWarning,
  ShieldCheck,
  Target,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { AppButton, LoadingState } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BRAND } from "@/constants/app";
import { useAuth } from "@/context/auth-context";
import { ApiClientError } from "@/services/api";
import { loginAccount } from "@/services/auth.service";

const PLATFORM_MODULES = [
  {
    name: "Interviews",
    subtitle: "Adaptive AI engine",
    icon: BrainCircuit,
  },
  {
    name: "Readiness",
    subtitle: "Scores & roadmaps",
    icon: Target,
  },
  {
    name: "Recruiter",
    subtitle: "Company simulations",
    icon: Building2,
  },
  {
    name: "Arena",
    subtitle: "Peer challenges",
    icon: Trophy,
  },
  {
    name: "Security",
    subtitle: "Enterprise auth",
    icon: ShieldCheck,
  },
  {
    name: "Access",
    subtitle: "Role-based RBAC",
    icon: KeyRound,
  },
] as const;

function LoginShell({ children }: { children: React.ReactNode }) {
  return (
    <section className="relative flex min-h-[calc(100vh-8rem)] w-full items-center py-10 sm:py-14 lg:py-16">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.2fr_0.95fr] lg:gap-0 lg:px-8">
        {/* Left column: Brand overview & unified 6-module architecture */}
        <div className="order-2 space-y-6 lg:order-1 lg:pr-12 xl:pr-16">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/"
              className="font-display text-lg font-bold tracking-[0.08em] text-foreground transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
              {BRAND.name}
            </Link>
            <Badge
              variant="secondary"
              className="rounded-full border border-border/80 bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground"
            >
              Career Workspace
            </Badge>
          </div>

          <div className="space-y-4">
            <h1 className="font-display text-3xl font-bold leading-[1.15] tracking-tight text-foreground sm:text-4xl lg:text-[2.65rem]">
              AI-powered interview prep and placement readiness in one workspace.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Practice adaptive technical interviews, diagnose resume gaps, simulate
              company-specific rounds, and compete in peer challenges inside role-governed
              workspaces built for measurable growth.
            </p>
          </div>

          <Card className="border-border/80 bg-card/80 shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Unified Platform Architecture
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  6 Connected Modules
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                {PLATFORM_MODULES.map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <div
                      key={mod.name}
                      className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-background/80 p-3 transition-colors hover:border-border"
                    >
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">
                          {mod.name}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {mod.subtitle}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1">
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 rounded-lg border-border/90 bg-card/70 px-3.5 text-xs font-medium text-primary hover:bg-muted/70 hover:text-primary"
            >
              <Link href="/">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                What is {BRAND.name} &amp; How It Works
                <ArrowUpRight className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
              </Link>
            </Button>
            <p className="text-xs text-muted-foreground">
              Student &middot; Mentor &middot; Administrator &middot; Verifiable progress
            </p>
          </div>
        </div>

        {/* Right column: Sign-in form */}
        <div className="order-1 w-full lg:order-2 lg:border-l lg:border-border/70 lg:pl-12 xl:pl-16">
          <div className="mx-auto w-full max-w-md space-y-5">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
                Sign in to {BRAND.name}
              </h2>
              <p className="text-sm text-muted-foreground">
                Sign in to your interview &amp; placement preparation workspace.
              </p>
            </div>

            {children}

            <p className="text-center text-xs text-muted-foreground">
              {BRAND.name} &mdash; {BRAND.tagline}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSession } = useAuth();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<{ code: string; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await loginAccount({ email: email.trim(), password });
      const perms = response.data.permissions ?? [];
      setSession(response.data.user, response.data.sessionId, perms);
      toast.success(`Welcome back, ${response.data.user.fullName}`);

      const rawNext = searchParams.get("next");
      const defaultPath = perms.includes("dashboard:admin")
        ? "/admin"
        : perms.includes("dashboard:mentor")
          ? "/mentor"
          : perms.includes("dashboard:student")
            ? "/dashboard"
            : "/security";
      const safeNext =
        rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : defaultPath;
      router.push(safeNext);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ code: err.code, message: err.message });
      } else {
        setError({ code: "UNKNOWN_ERROR", message: "Unable to sign in. Please try again." });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <LoginShell>
      <Card className="border-border/80 bg-card shadow-sm">
        <CardContent className="p-5 sm:p-6">
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
            {error ? (
              <Alert variant={error.code === "EMAIL_NOT_VERIFIED" ? "warning" : "destructive"}>
                {error.code === "EMAIL_NOT_VERIFIED" ? (
                  <MailWarning className="h-4 w-4" />
                ) : (
                  <AlertCircle className="h-4 w-4" />
                )}
                <AlertTitle>
                  {error.code === "ACCOUNT_LOCKED"
                    ? "Account temporarily locked"
                    : error.code === "EMAIL_NOT_VERIFIED"
                      ? "Email verification required"
                      : "Sign in failed"}
                </AlertTitle>
                <AlertDescription className="space-y-2">
                  <p>{error.message}</p>
                  {error.code === "EMAIL_NOT_VERIFIED" ? (
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/verify-email?email=${encodeURIComponent(email.trim())}`}>
                        Resend verification email
                      </Link>
                    </Button>
                  ) : null}
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-muted-foreground transition-colors hover:text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground hover:bg-transparent hover:text-foreground"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <AppButton
              type="submit"
              className="w-full"
              size="lg"
              loading={isSubmitting}
              loadingText="Signing in..."
            >
              Sign in
            </AppButton>

            <p className="pt-1 text-center text-xs text-muted-foreground">
              Need a workspace account?{" "}
              <Link href="/register" className="font-medium text-primary hover:underline">
                Create an account
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </LoginShell>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <LoginShell>
          <Card className="border-border/80 bg-card shadow-sm">
            <CardContent className="p-5 sm:p-6">
              <LoadingState variant="lines" count={3} />
            </CardContent>
          </Card>
        </LoginShell>
      }
    >
      <LoginForm />
    </React.Suspense>
  );
}
