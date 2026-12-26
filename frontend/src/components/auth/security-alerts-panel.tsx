"use client";

import * as React from "react";
import { AlertTriangle, Bell, Check, Info, RefreshCw, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { DashboardCard, EmptyState, LoadingState } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatTimestamp } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import { fetchSecurityAlerts, markAlertAsRead } from "@/services/auth.service";
import type { SecurityAlertItem, SecurityAlertSeverity } from "@/types";

function severityBadge(severity: SecurityAlertSeverity): "destructive" | "warning" | "secondary" {
  if (severity === "critical") return "destructive";
  if (severity === "warning") return "warning";
  return "secondary";
}

function SeverityIcon({ severity }: { severity: SecurityAlertSeverity }) {
  if (severity === "critical") return <ShieldAlert className="h-4 w-4 text-destructive" />;
  if (severity === "warning") return <AlertTriangle className="h-4 w-4 text-warning" />;
  return <Info className="h-4 w-4 text-primary" />;
}

export function SecurityAlertsPanel() {
  const [alerts, setAlerts] = React.useState<SecurityAlertItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [markingId, setMarkingId] = React.useState<string | null>(null);

  const loadAlerts = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await fetchSecurityAlerts(1, 20);
      setAlerts(result.items);
      setUnreadCount(result.meta?.unreadCount ?? 0);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load security alerts.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAlerts();
  }, [loadAlerts]);

  const handleMarkRead = async (alertId: string) => {
    setMarkingId(alertId);
    try {
      await markAlertAsRead(alertId);
      setAlerts((prev) =>
        prev.map((a) =>
          a.id === alertId ? { ...a, isRead: true, readAt: new Date().toISOString() } : a
        )
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      toast.success("Alert marked as read.");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Unable to update alert.");
    } finally {
      setMarkingId(null);
    }
  };

  if (isLoading) return <LoadingState variant="panel" />;

  return (
    <DashboardCard
      title="Security Alerts"
      description="Important account security events including new device sign-ins, lockouts, password changes, and session terminations."
      headerAction={
        <div className="flex items-center gap-2">
          {unreadCount > 0 ? <Badge variant="destructive">{unreadCount} unread</Badge> : null}
          <Button variant="outline" size="sm" onClick={() => void loadAlerts()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      }
    >
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to load security alerts</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : alerts.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="No security alerts"
          description="Your account has no recorded security alerts. Critical events will appear here automatically."
        />
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-start sm:justify-between ${
                alert.isRead ? "border-border bg-background" : "border-primary/30 bg-primary/[0.03]"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 shrink-0">
                  <SeverityIcon severity={alert.severity} />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{alert.title}</p>
                    <Badge variant={severityBadge(alert.severity)} className="capitalize">
                      {alert.severity}
                    </Badge>
                    {!alert.isRead ? <Badge variant="outline">Unread</Badge> : null}
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{alert.message}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {formatTimestamp(alert.createdAt)}
                    {alert.emailSent ? " · Email sent" : ""}
                  </p>
                </div>
              </div>

              {!alert.isRead ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={markingId === alert.id}
                  onClick={() => void handleMarkRead(alert.id)}
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark read
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </DashboardCard>
  );
}
