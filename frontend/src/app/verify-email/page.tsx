"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { AppButton, LoadingState } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ApiClientError } from "@/services/api";
import { resendVerification, verifyEmailAddress } from "@/services/auth.service";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get("token") ?? "";
  const initialEmail = searchParams.get("email") ?? "";

  const [status, setStatus] = React.useState<"idle" | "verifying" | "success" | "error">(
    initialToken ? "verifying" : "idle"
  );
  const [message, setMessage] = React.useState<string>("");
  const [resendEmail, setResendEmail] = React.useState(initialEmail);
  const [isResending, setIsResending] = React.useState(false);
  const [resendFeedback, setResendFeedback] = React.useState<{
    variant: "success" | "warning" | "destructive";
    text: string;
  } | null>(null);
  const attemptedRef = React.useRef(false);

  React.useEffect(() => {
    if (!initialToken || attemptedRef.current) return;
    attemptedRef.current = true;

    verifyEmailAddress(initialToken)
      .then((res) => {
        setStatus("success");
        setMessage(res.message);
        toast.success("Email verified successfully!");
      })
      .catch((err) => {
        setStatus("error");
        setMessage(
          err instanceof ApiClientError
            ? err.message
            : "Verification failed. Please request a new link."
        );
      });
  }, [initialToken]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setResendFeedback(null);
    setIsResending(true);

    try {
      const res = await resendVerification(resendEmail.trim());
      setResendFeedback({
        variant: res.data.alreadyVerified || res.data.emailSent ? "success" : "warning",
        text: res.message,
      });
      toast.info(res.message);
    } catch (err) {
      setResendFeedback({
        variant: "destructive",
        text: err instanceof ApiClientError ? err.message : "Could not resend verification email.",
      });
    } finally {
      setIsResending(false);
    }
  };

  return (
    <AuthCardShell
      title="Email verification"
      description="Confirm your email address to activate full PREPORA access."
      footer={
        <Link href="/login" className="font-medium text-primary hover:underline">
          Back to Sign In
        </Link>
      }
    >
      <div className="space-y-5">
        {status === "verifying" ? (
          <div className="space-y-3 py-2 text-center">
            <LoadingState variant="lines" count={2} />
            <p className="text-xs text-muted-foreground">Validating verification token...</p>
          </div>
        ) : null}

        {status === "success" ? (
          <div className="space-y-4">
            <Alert variant="success">
              <CheckCircle2 className="h-4 w-4" />
              <AlertTitle>Verification complete</AlertTitle>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
            <Button asChild className="w-full" size="lg">
              <Link href="/login">Continue to Sign In</Link>
            </Button>
          </div>
        ) : null}

        {status === "error" ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Verification link invalid</AlertTitle>
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null}

        {status !== "success" ? (
          <>
            {status === "error" ? <Separator /> : null}
            <form onSubmit={(e) => void handleResend(e)} className="space-y-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">Request a new verification email</p>
                <p className="text-xs text-muted-foreground">
                  Enter the email address associated with your unverified account.
                </p>
              </div>

              {resendFeedback ? (
                <Alert variant={resendFeedback.variant}>
                  <Mail className="h-4 w-4" />
                  <AlertDescription>{resendFeedback.text}</AlertDescription>
                </Alert>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="resend-email">Email address</Label>
                <Input
                  id="resend-email"
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                />
              </div>

              <AppButton
                type="submit"
                variant="outline"
                className="w-full"
                loading={isResending}
                loadingText="Sending..."
                leftIcon={<Send className="h-4 w-4" />}
              >
                Send Verification Link
              </AppButton>
            </form>
          </>
        ) : null}
      </div>
    </AuthCardShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <React.Suspense
      fallback={
        <AuthCardShell title="Email verification" description="Checking verification link...">
          <LoadingState variant="lines" count={2} />
        </AuthCardShell>
      }
    >
      <VerifyEmailContent />
    </React.Suspense>
  );
}
