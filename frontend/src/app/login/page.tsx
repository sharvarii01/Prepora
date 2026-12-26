"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Eye, EyeOff, LogIn, MailWarning } from "lucide-react";
import { toast } from "sonner";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { AppButton, LoadingState } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/auth-context";
import { ApiClientError } from "@/services/api";
import { loginAccount } from "@/services/auth.service";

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
    <AuthCardShell
      title="Welcome back"
      description="Sign in to access your PREPORA account and security settings."
      footer={
        <span>
          New to PREPORA?{" "}
          <Link href="/register" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </span>
      }
    >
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
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-primary hover:underline"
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
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <AppButton
          type="submit"
          className="w-full"
          size="lg"
          loading={isSubmitting}
          loadingText="Signing in..."
          leftIcon={<LogIn className="h-4 w-4" />}
        >
          Sign In
        </AppButton>
      </form>
    </AuthCardShell>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <AuthCardShell title="Welcome back" description="Loading sign-in form...">
          <LoadingState variant="lines" count={3} />
        </AuthCardShell>
      }
    >
      <LoginForm />
    </React.Suspense>
  );
}
