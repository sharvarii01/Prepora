"use client";

import Link from "next/link";
import { AlertTriangle, History, KeyRound, MailCheck, MonitorSmartphone, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ChangePasswordPanel } from "@/components/auth/change-password-panel";
import { LoginHistoryPanel } from "@/components/auth/login-history-panel";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { SecurityAlertsPanel } from "@/components/auth/security-alerts-panel";
import { SessionsPanel } from "@/components/auth/sessions-panel";
import { DashboardCard, PageContainer, PageHeader, StatCard } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/context/auth-context";
import { formatTimestamp } from "@/lib/utils";

function SecurityContent() {
  const { user } = useAuth();

  return (
    <PageContainer size="wide" className="space-y-8 py-10">
      <PageHeader
        eyebrow="Account Protection"
        title="Account Security"
        description="Manage your password policy, monitor active devices, review login history, and respond to security alerts."
        badge={
          user ? (
            <Badge variant={user.isEmailVerified ? "success" : "warning"}>
              {user.isEmailVerified ? "Verified Email" : "Unverified"}
            </Badge>
          ) : null
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/sessions">
                <MonitorSmartphone className="h-4 w-4" />
                Active Sessions
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/login-history">
                <History className="h-4 w-4" />
                Login History
              </Link>
            </Button>
          </div>
        }
      />

      {user?.isPasswordExpired ? (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Password update required</AlertTitle>
          <AlertDescription>
            Your password has expired according to the platform password policy. Update your
            password below to restore access to protected PREPORA features.
          </AlertDescription>
        </Alert>
      ) : null}

      {user ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Account Role"
            value={<span className="capitalize">{user.role}</span>}
            icon={<ShieldCheck className="h-4 w-4" />}
            tone="primary"
            description="Default registration tier enforced server-side."
          />
          <StatCard
            label="Email Status"
            value={user.isEmailVerified ? "Verified" : "Pending"}
            icon={<MailCheck className="h-4 w-4" />}
            tone={user.isEmailVerified ? "success" : "warning"}
            description={
              user.emailVerifiedAt
                ? `Verified ${formatTimestamp(user.emailVerifiedAt)}`
                : user.email
            }
          />
          <StatCard
            label="Last Sign-In"
            value={user.lastLoginAt ? formatTimestamp(user.lastLoginAt) : "Current"}
            icon={<History className="h-4 w-4" />}
            description="Tracked via server-side session records."
          />
          <StatCard
            label="Password Updated"
            value={formatTimestamp(user.passwordChangedAt)}
            icon={<KeyRound className="h-4 w-4" />}
            tone={user.isPasswordExpired ? "warning" : "default"}
            description={
              user.passwordExpiresAt
                ? `Expires ${formatTimestamp(user.passwordExpiresAt)}`
                : "No forced periodic expiration configured."
            }
          />
        </div>
      ) : null}

      <Tabs defaultValue="password" className="space-y-6">
        <TabsList className="w-fit flex flex-wrap h-auto">
          <TabsTrigger value="password">Password & Profile</TabsTrigger>
          <TabsTrigger value="sessions">Active Sessions</TabsTrigger>
          <TabsTrigger value="history">Login History</TabsTrigger>
          <TabsTrigger value="alerts">Security Alerts</TabsTrigger>
        </TabsList>

        <TabsContent value="password" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ChangePasswordPanel />
            </div>
            <DashboardCard
              title="Security Protections Active"
              description="Server-side safeguards protecting your PREPORA session."
            >
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li className="flex items-center justify-between gap-2">
                  <span>HTTP-only cookies</span>
                  <Badge variant="success">Enabled</Badge>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>CSRF double-submit</span>
                  <Badge variant="success">Enabled</Badge>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>Refresh token rotation</span>
                  <Badge variant="success">Enabled</Badge>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>Password history checks</span>
                  <Badge variant="success">Enabled</Badge>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>Brute-force lockout</span>
                  <Badge variant="success">Enabled</Badge>
                </li>
              </ul>
            </DashboardCard>
          </div>
        </TabsContent>

        <TabsContent value="sessions">
          <SessionsPanel />
        </TabsContent>

        <TabsContent value="history">
          <LoginHistoryPanel />
        </TabsContent>

        <TabsContent value="alerts">
          <SecurityAlertsPanel />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}

export default function SecurityPage() {
  return (
    <ProtectedRoute>
      <SecurityContent />
    </ProtectedRoute>
  );
}
