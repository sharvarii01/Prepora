"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LoginHistoryPanel } from "@/components/auth/login-history-panel";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { PageContainer, PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";

export default function LoginHistoryPage() {
  return (
    <ProtectedRoute>
      <PageContainer size="wide" className="space-y-8 py-10">
        <PageHeader
          eyebrow="Security Audit"
          title="Login History"
          description="Review successful logins, failed attempts, temporary lockouts, and device details recorded for your account."
          actions={
            <Button asChild variant="outline" size="sm">
              <Link href="/security">
                <ArrowLeft className="h-4 w-4" />
                Back to Security
              </Link>
            </Button>
          }
        />
        <LoginHistoryPanel />
      </PageContainer>
    </ProtectedRoute>
  );
}
