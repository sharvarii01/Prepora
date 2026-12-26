"use client";

import * as React from "react";
import {
  Activity,
  KeyRound,
  Link2,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { PermissionGate } from "@/components/auth/permission-gate";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { AuditLogsPanel } from "@/components/rbac/audit-logs-panel";
import { MentorAssignmentsPanel } from "@/components/rbac/mentor-assignments-panel";
import { ReadinessConfigPanel } from "@/components/rbac/readiness-config-panel";
import { RolesPermissionsPanel } from "@/components/rbac/roles-permissions-panel";
import { UsersManagementPanel } from "@/components/rbac/users-management-panel";
import { LoadingState, PageContainer, PageHeader, StatCard } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiClientError } from "@/services/api";
import { fetchAdminDashboardMetrics } from "@/services/rbac.service";
import type { AdminDashboardMetrics } from "@/types";

function AdminDashboardContent() {
  const [metrics, setMetrics] = React.useState<AdminDashboardMetrics | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetchAdminDashboardMetrics()
      .then((res) => setMetrics(res))
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : "Failed to load admin metrics.")
      )
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <PageContainer size="wide" className="space-y-8 py-10">
      <PageHeader
        eyebrow="Administration & RBAC"
        title="Admin Control Console"
        description="Manage platform users, role assignments, granular permissions, mentor-student relationships, and security audit logs."
        badge={<Badge variant="default">Administrator</Badge>}
      />

      {isLoading ? (
        <LoadingState variant="cards" count={4} />
      ) : error ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to load platform metrics</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : metrics ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Users"
            value={metrics.totalUsers}
            tone="primary"
            icon={<Users className="h-4 w-4" />}
            description={`${metrics.studentsCount} students · ${metrics.mentorsCount} mentors · ${metrics.adminsCount} admins`}
          />
          <StatCard
            label="Active Sessions"
            value={metrics.activeSessionsCount}
            tone="success"
            icon={<Activity className="h-4 w-4" />}
            description={`${metrics.activeUsers} active user accounts`}
          />
          <StatCard
            label="Roles & Permissions"
            value={`${metrics.rolesCount} / ${metrics.permissionsCount}`}
            icon={<KeyRound className="h-4 w-4" />}
            description={`${metrics.activeAssignmentsCount} active mentor assignments`}
          />
          <StatCard
            label="Audit Events"
            value={metrics.auditLogsCount}
            tone={metrics.deniedAccessCount > 0 ? "warning" : "default"}
            icon={
              metrics.deniedAccessCount > 0 ? (
                <ShieldAlert className="h-4 w-4" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )
            }
            description={`${metrics.deniedAccessCount} denied access attempts recorded`}
          />
        </div>
      ) : null}

      <Tabs defaultValue="users" className="space-y-6">
        <TabsList className="w-fit flex flex-wrap h-auto">
          <PermissionGate permission="user:read">
            <TabsTrigger value="users">Users & Roles</TabsTrigger>
          </PermissionGate>
          <PermissionGate permission="role:read">
            <TabsTrigger value="permissions">Roles & Permissions</TabsTrigger>
          </PermissionGate>
          <PermissionGate permission="mentor:assign">
            <TabsTrigger value="mentors">
              <Link2 className="h-3.5 w-3.5 mr-1.5" />
              Mentor Assignments
            </TabsTrigger>
          </PermissionGate>
          <PermissionGate permission="audit:read">
            <TabsTrigger value="audit">Audit Logs</TabsTrigger>
          </PermissionGate>
          <PermissionGate permission="platform:manage">
            <TabsTrigger value="readiness">Readiness Weights</TabsTrigger>
          </PermissionGate>
        </TabsList>

        <TabsContent value="users">
          <UsersManagementPanel />
        </TabsContent>
        <TabsContent value="permissions">
          <RolesPermissionsPanel />
        </TabsContent>
        <TabsContent value="mentors">
          <MentorAssignmentsPanel />
        </TabsContent>
        <TabsContent value="audit">
          <AuditLogsPanel />
        </TabsContent>
        <TabsContent value="readiness">
          <ReadinessConfigPanel />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}

export default function AdminDashboardPage() {
  return (
    <ProtectedRoute requiredPermissions={["dashboard:admin"]}>
      <AdminDashboardContent />
    </ProtectedRoute>
  );
}
