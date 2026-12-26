"use client";

import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { EmptyState, PageContainer } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-context";

export default function UnauthorizedPage() {
  const { isAuthenticated, getDefaultDashboardPath } = useAuth();

  return (
    <PageContainer size="narrow" className="py-24">
      <EmptyState
        icon={<ShieldAlert className="h-5 w-5 text-destructive" />}
        title="Access restricted"
        description="Your current role does not include the permissions required to view this page. If you believe this is unexpected, contact an Administrator."
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button asChild>
              <Link href={isAuthenticated ? getDefaultDashboardPath() : "/login"}>
                <ArrowLeft className="h-4 w-4" />
                {isAuthenticated ? "Go to My Dashboard" : "Sign In"}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Foundation Overview</Link>
            </Button>
          </div>
        }
      />
    </PageContainer>
  );
}
