"use client";

import * as React from "react";
import Link from "next/link";
import {
  Briefcase,
  FileUp,
  LineChart,
  Lock,
  Mic,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  DashboardCard,
  EmptyState,
  LoadingState,
  PageContainer,
  PageHeader,
  SectionHeader,
  StatCard,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatTimestamp } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import { fetchStudentDashboard } from "@/services/rbac.service";
import type { AuthUser, MentorSummary } from "@/types";

const STUDENT_CAPABILITIES = [
  {
    permission: "resume:upload",
    title: "Resume Upload & Diagnostics",
    description: "Upload resumes for structured evaluation and gap analysis.",
    icon: FileUp,
    phase: "Active",
    href: "/readiness",
  },
  {
    permission: "interview:create",
    title: "Adaptive AI Interviews",
    description: "Participate in dynamic technical and behavioral interviews.",
    icon: Mic,
    phase: "Active",
    href: "/interviews",
  },
  {
    permission: "simulation:access",
    title: "Company Simulations",
    description: "Practice company-specific recruitment screening workflows.",
    icon: Briefcase,
    phase: "Active",
    href: "/recruiter",
  },
  {
    permission: "challenge:participate",
    title: "Peer Challenge Arena",
    description: "Participate in coding and interview preparation challenges.",
    icon: Trophy,
    phase: "Active",
    href: "/challenges",
  },
  {
    permission: "readiness:track",
    title: "Placement Readiness",
    description: "Track skill readiness progression and personalized milestones.",
    icon: LineChart,
    phase: "Active",
    href: "/readiness",
  },
];

function StudentDashboardContent() {
  const [data, setData] = React.useState<{
    user: AuthUser;
    permissions: string[];
    activeSessionCount: number;
    assignedMentors: MentorSummary[];
  } | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetchStudentDashboard()
      .then((res) => setData(res))
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : "Failed to load dashboard.")
      )
      .finally(() => setIsLoading(false));
  }, []);

  const permissionSet = React.useMemo(() => new Set(data?.permissions ?? []), [data]);

  return (
    <PageContainer size="wide" className="space-y-8 py-10">
      <PageHeader
        eyebrow="Student Workspace"
        title={data ? `Welcome, ${data.user.fullName}` : "Student Dashboard"}
        description="Your personal preparation hub. Capabilities below are dynamically rendered from your server-resolved permissions."
        badge={<Badge variant="accent">Student Role</Badge>}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/security">
              <ShieldCheck className="h-4 w-4" />
              Account Security
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <div className="space-y-4">
          <LoadingState variant="cards" count={3} />
          <LoadingState variant="panel" />
        </div>
      ) : error ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to load Student Dashboard</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label="Active Permissions"
              value={data.permissions.length}
              tone="primary"
              icon={<ShieldCheck className="h-4 w-4" />}
              description="Enforced server-side across PREPORA APIs."
            />
            <StatCard
              label="Assigned Mentors"
              value={data.assignedMentors.length}
              tone={data.assignedMentors.length > 0 ? "success" : "default"}
              icon={<Users className="h-4 w-4" />}
              description="Mentors authorized to review your progress."
            />
            <StatCard
              label="Active Sessions"
              value={data.activeSessionCount}
              icon={<ShieldCheck className="h-4 w-4" />}
              description="Devices currently signed in to your account."
            />
          </div>

          <section className="space-y-4">
            <SectionHeader
              title="Permitted Capabilities"
              description="Modules enabled for your role. Preparation engines will activate as their phases ship."
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {STUDENT_CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                const granted = permissionSet.has(cap.permission);
                const cardBody = (
                  <DashboardCard
                    className={
                      granted
                        ? cap.href
                          ? "h-full transition-shadow hover:shadow-elevated hover:border-primary/40"
                          : "h-full"
                        : "h-full opacity-60"
                    }
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <Icon className="h-4 w-4" />
                        </div>
                        <Badge variant={granted ? (cap.href ? "accent" : "success") : "secondary"}>
                          {granted ? (
                            cap.phase
                          ) : (
                            <>
                              <Lock className="h-3 w-3" />
                              Restricted
                            </>
                          )}
                        </Badge>
                      </div>
                      <div className="space-y-1">
                        <h3 className="font-display text-sm font-semibold text-foreground">
                          {cap.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {cap.description}
                        </p>
                      </div>
                      <p className="font-mono text-[11px] text-primary">{cap.permission}</p>
                    </div>
                  </DashboardCard>
                );

                return granted && cap.href ? (
                  <Link key={cap.permission} href={cap.href} className="block h-full">
                    {cardBody}
                  </Link>
                ) : (
                  <div key={cap.permission} className="h-full">
                    {cardBody}
                  </div>
                );
              })}
            </div>
          </section>

          <DashboardCard
            title="Assigned Mentors"
            description="Mentors paired with your account by a PREPORA Administrator."
          >
            {data.assignedMentors.length === 0 ? (
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No mentor assigned yet"
                description="Once an administrator assigns a mentor to your account, their details will appear here."
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {data.assignedMentors.map((mentor) => (
                  <div
                    key={mentor.id}
                    className="rounded-xl border border-border bg-background p-4 space-y-1"
                  >
                    <p className="text-sm font-semibold text-foreground">{mentor.fullName}</p>
                    <p className="text-xs text-muted-foreground">{mentor.email}</p>
                    {mentor.notes ? (
                      <p className="text-xs text-muted-foreground pt-1">{mentor.notes}</p>
                    ) : null}
                    <p className="font-mono text-[11px] text-muted-foreground pt-1">
                      Assigned {formatTimestamp(mentor.assignedAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </DashboardCard>
        </>
      ) : null}
    </PageContainer>
  );
}

export default function StudentDashboardPage() {
  return (
    <ProtectedRoute requiredPermissions={["dashboard:student"]}>
      <StudentDashboardContent />
    </ProtectedRoute>
  );
}
