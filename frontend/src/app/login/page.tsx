"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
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
import { BrandLogo } from "@/components/common/brand-logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { AppButton, LoadingState } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/context/auth-context";
import { ApiClientError } from "@/services/api";
import { loginAccount } from "@/services/auth.service";

const PLATFORM_MODULES = [
  { name: "Interviews", subtitle: "Adaptive AI", icon: BrainCircuit },
  { name: "Readiness", subtitle: "Skill scores", icon: Target },
  { name: "Recruiter", subtitle: "Company sims", icon: Building2 },
  { name: "Arena", subtitle: "Challenges", icon: Trophy },
  { name: "Security", subtitle: "Auth & sessions", icon: ShieldCheck },
  { name: "Access", subtitle: "Role control", icon: KeyRound },
] as const;

function LoginShell({ children }: { children: React.ReactNode }) {
  return (
    <section className="relative flex min-h-screen w-full items-center justify-center px-4 py-12 sm:px-8 lg:px-12">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-[1.15fr_auto_1fr] lg:gap-16 xl:max-w-7xl xl:gap-20">
        {/* Left column: Minimal brand intro + 6 modules */}
        <div className="order-2 space-y-9 lg:order-1">
          <div className="origin-left sm:scale-110">
            <BrandLogo showTagline />
          </div>

          <div className="space-y-4">
            <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl xl:text-[3.4rem]">
              Prepare smarter.
              <br />
              Get placement-ready.
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base xl:text-lg">
              Adaptive AI interviews, resume readiness, and company simulations in one calm
              workspace.
            </p>
          </div>

          <div className="grid max-w-xl grid-cols-2 gap-x-8 gap-y-5 pt-2 sm:grid-cols-3">
            {PLATFORM_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div key={mod.name} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{mod.name}</p>
                    <p className="text-xs text-muted-foreground">{mod.subtitle}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <Separator orientation="vertical" className="hidden h-[26rem] lg:order-2 lg:block" />

        {/* Right column: Focused sign-in card */}
        <div className="order-1 mx-auto w-full max-w-[30rem] space-y-7 lg:order-3">
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Sign in
            </h2>
            <p className="text-sm text-muted-foreground sm:text-[15px]">
              Enter your account details to continue.
            </p>
          </div>

          {children}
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
        <CardContent className="p-7 sm:p-9">
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6" noValidate>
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

            <div className="space-y-2.5">
              <Label htmlFor="email" className="text-[15px]">
                Email
              </Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 text-[15px]"
                required
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="password" className="text-[15px]">
                  Password
                </Label>
                <Link
                  href="/forgot-password"
                  className="shrink-0 whitespace-nowrap text-[13px] text-muted-foreground transition-colors hover:text-primary hover:underline"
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
                  className="h-11 pr-11 text-[15px]"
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
              className="h-12 w-full text-[15px]"
              size="lg"
              loading={isSubmitting}
              loadingText="Signing in..."
            >
              Sign in
            </AppButton>

            <p className="text-center text-sm text-muted-foreground">
              No account yet?{" "}
              <Link href="/register" className="font-medium text-primary hover:underline">
                Create one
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
            <CardContent className="p-7 sm:p-9">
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
