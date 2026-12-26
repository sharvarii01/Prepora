"use client";

import * as React from "react";
import { Globe, Laptop, LogOut, RefreshCw, Smartphone, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AppButton,
  ConfirmDialog,
  DashboardCard,
  EmptyState,
  LoadingState,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-context";
import { formatTimestamp } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import {
  fetchActiveSessions,
  revokeAllOtherSessions,
  revokeSession,
} from "@/services/auth.service";
import type { ActiveSession } from "@/types";

export function SessionsPanel() {
  const router = useRouter();
  const { clearSession } = useAuth();
  const [sessions, setSessions] = React.useState<ActiveSession[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [isRevokingAll, setIsRevokingAll] = React.useState(false);

  const loadSessions = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await fetchActiveSessions();
      setSessions(list);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load active sessions.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const handleRevokeOne = async (sessionId: string) => {
    setBusyId(sessionId);
    try {
      const res = await revokeSession(sessionId);
      toast.success(res.message);
      if (res.data.isCurrentRevoked) {
        clearSession();
        router.push("/login");
        return;
      }
      setSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to terminate session.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeOthers = async () => {
    setIsRevokingAll(true);
    try {
      const res = await revokeAllOtherSessions();
      toast.success(res.message);
      await loadSessions();
    } catch (err) {
      toast.error(
        err instanceof ApiClientError ? err.message : "Failed to terminate other sessions."
      );
    } finally {
      setIsRevokingAll(false);
    }
  };

  const hasOtherSessions = sessions.some((s) => !s.isCurrent);

  if (isLoading) {
    return <LoadingState variant="panel" />;
  }

  return (
    <DashboardCard
      title="Active Sessions"
      description="Devices currently signed in to your PREPORA account. Revoked sessions lose access immediately."
      headerAction={
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadSessions()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {hasOtherSessions ? (
            <ConfirmDialog
              trigger={
                <AppButton
                  variant="destructive"
                  size="sm"
                  loading={isRevokingAll}
                  loadingText="Revoking..."
                  leftIcon={<LogOut className="h-3.5 w-3.5" />}
                >
                  Sign Out Others
                </AppButton>
              }
              title="Terminate all other sessions?"
              description="Every device except your current browser session will be signed out immediately and will need to sign in again."
              confirmLabel="Terminate Other Sessions"
              destructive
              onConfirm={() => void handleRevokeOthers()}
            />
          ) : null}
        </div>
      }
    >
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to load sessions</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={<Laptop className="h-5 w-5" />}
          title="No active sessions"
          description="No active session records were returned for your account."
        />
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => {
            const isMobileDevice =
              session.deviceType === "mobile" || session.deviceType === "tablet";
            return (
              <div
                key={session.sessionId}
                className="flex flex-col gap-4 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    {isMobileDevice ? (
                      <Smartphone className="h-5 w-5" />
                    ) : (
                      <Laptop className="h-5 w-5" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">{session.deviceName}</p>
                      {session.isCurrent ? <Badge variant="success">This device</Badge> : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {session.browser} · {session.os}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground font-mono">
                      <span className="inline-flex items-center gap-1">
                        <Globe className="h-3 w-3" />
                        {session.ipAddress}
                      </span>
                      <span>Last active: {formatTimestamp(session.lastActiveAt)}</span>
                      <span>Expires: {formatTimestamp(session.expiresAt)}</span>
                    </div>
                  </div>
                </div>

                <ConfirmDialog
                  trigger={
                    <AppButton
                      variant={session.isCurrent ? "outline" : "destructive"}
                      size="sm"
                      loading={busyId === session.sessionId}
                      loadingText="Ending..."
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    >
                      {session.isCurrent ? "Sign Out" : "Terminate"}
                    </AppButton>
                  }
                  title={session.isCurrent ? "Sign out of this device?" : "Terminate this session?"}
                  description={
                    session.isCurrent
                      ? "Your current session will end immediately and you will be redirected to sign in."
                      : `The session on ${session.deviceName} (${session.ipAddress}) will be revoked immediately.`
                  }
                  confirmLabel={session.isCurrent ? "Sign Out" : "Terminate"}
                  destructive={!session.isCurrent}
                  onConfirm={() => void handleRevokeOne(session.sessionId)}
                />
              </div>
            );
          })}
        </div>
      )}
    </DashboardCard>
  );
}
