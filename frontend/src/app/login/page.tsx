"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  Building2,
  Eye,
  EyeOff,
  MailWarning,
  ShieldCheck,
  Target,
} from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/common/brand-logo";
import { AppButton, LoadingState } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/context/auth-context";
import { ApiClientError } from "@/services/api";
import { loginAccount } from "@/services/auth.service";

const HIGHLIGHTS = [
  {
    title: "Adaptive AI Interviews",
    subtitle: "Dynamic difficulty and contextual follow-ups.",
    icon: BrainCircuit,
    tone: "bg-primary/10 text-primary",
  },
  {
    title: "Placement Readiness Engine",
    subtitle: "Resume diagnostics, skill scores, and roadmaps.",
    icon: Target,
    tone: "bg-accent/10 text-accent",
  },
  {
    title: "AI Recruiter Simulator",
    subtitle: "Company-specific multi-round practice sessions.",
    icon: Building2,
    tone: "bg-primary/10 text-primary",
  },
] as const;

function LoginShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen w-full bg-background lg:grid-cols-[1.05fr_0.95fr]">
      {/* Left Brand Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-border/80 bg-muted/35 p-10 lg:flex xl:p-14">
        <div
          aria-hidden="true"
          className="bg-grid-subtle pointer-events-none absolute inset-0 opacity-65"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-primary/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-accent/12 blur-3xl"
        />

        <div className="relative">
          <BrandLogo showTagline href="/" />
        </div>

        <div className="relative max-w-lg space-y-8">
          <div className="space-y-4">
            <h1 className="font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-foreground xl:text-[2.95rem]">
              Prepare smarter.{" "}
              <span className="brand-gradient-text block">Land your next role.</span>
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground">
              Everything you need to practice interviews, diagnose skill gaps, and track placement
              readiness in one calm workspace.
            </p>
          </div>

          <div className="space-y-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-center gap-3.5 rounded-xl border border-border/80 bg-card/85 px-4 py-3.5 shadow-sm backdrop-blur-sm"
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.tone}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>Built for Students, Mentors, and Administrators</span>
        </div>
      </aside>

      {/* Right Form Panel */}
      <main className="flex min-h-screen flex-col justify-between bg-background px-6 py-8 sm:px-10 lg:px-14">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <BrandLogo href="/" />
          </div>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="ml-auto -mr-2 text-muted-foreground hover:text-foreground"
          >
            <Link href="/">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to home
            </Link>
          </Button>
        </div>

        <div className="mx-auto w-full max-w-[26rem] py-10">
          <div className="mb-8 space-y-2">
            <h2 className="font-display text-3xl font-bold tracking-tight text-foreground">
              Welcome back
            </h2>
            <p className="text-sm text-muted-foreground">
              Sign in to continue to your PREPORA workspace.
            </p>
          </div>

          {children}
        </div>

        <div className="space-y-4">
          <Separator />
          <p className="text-center text-xs text-muted-foreground">
            Protected with HTTP-only sessions, CSRF checks, and account lockout.
          </p>
        </div>
      </main>
    </div>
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
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5" noValidate>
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
            className="h-11 bg-card shadow-sm"
            required
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/forgot-password"
              className="shrink-0 whitespace-nowrap text-xs font-medium text-muted-foreground transition-colors hover:text-primary hover:underline"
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
              className="h-11 bg-card pr-11 shadow-sm"
              required
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-1.5 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground hover:bg-transparent hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        <AppButton
          type="submit"
          className="h-11 w-full text-sm font-semibold shadow-sm"
          size="lg"
          loading={isSubmitting}
          loadingText="Signing in..."
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          Sign in
        </AppButton>

        <p className="pt-2 text-center text-sm text-muted-foreground">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            Create one
          </Link>
        </p>
      </form>
    </LoginShell>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <LoginShell>
          <LoadingState variant="lines" count={3} />
        </LoginShell>
      }
    >
      <LoginForm />
    </React.Suspense>
  );
}
