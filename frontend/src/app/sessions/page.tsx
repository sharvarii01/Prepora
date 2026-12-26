"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { SessionsPanel } from "@/components/auth/sessions-panel";
import { PageContainer, PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";

export default function SessionsPage() {
  return (
    <ProtectedRoute>
      <PageContainer size="wide" className="space-y-8 py-10">
        <PageHeader
          eyebrow="Session Management"
          title="Active Sessions"
          description="Inspect every device signed in to your account and revoke unfamiliar or inactive sessions immediately."
          actions={
            <Button asChild variant="outline" size="sm">
              <Link href="/security">
                <ArrowLeft className="h-4 w-4" />
                Back to Security
              </Link>
            </Button>
          }
        />
        <SessionsPanel />
      </PageContainer>
    </ProtectedRoute>
  );
}
