"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, MailCheck, Send } from "lucide-react";
import { AuthCardShell } from "@/components/auth/auth-card-shell";
import { AppButton } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiClientError } from "@/services/api";
import { forgotPasswordRequest } from "@/services/auth.service";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await forgotPasswordRequest(email.trim());
      setSubmittedMessage(res.message);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to process password reset request right now."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthCardShell
      title="Forgot password"
      description="Enter your email address and we will send you a time-limited reset link."
      footer={
        <span>
          Remembered your password?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </span>
      }
    >
      {submittedMessage ? (
        <Alert variant="success">
          <MailCheck className="h-4 w-4" />
          <AlertTitle>Check your inbox</AlertTitle>
          <AlertDescription>{submittedMessage}</AlertDescription>
        </Alert>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Request failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <AppButton
            type="submit"
            className="w-full"
            size="lg"
            loading={isSubmitting}
            loadingText="Sending link..."
            leftIcon={<Send className="h-4 w-4" />}
          >
            Send Reset Link
          </AppButton>
        </form>
      )}
    </AuthCardShell>
  );
}
