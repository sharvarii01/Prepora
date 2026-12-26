"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, History, RefreshCw } from "lucide-react";
import { DashboardCard, EmptyState, LoadingState } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatTimestamp } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import { fetchLoginHistory } from "@/services/auth.service";
import type { LoginActivityItem, LoginActivityStatus, PaginationMeta } from "@/types";

function getStatusVariant(
  status: LoginActivityStatus
): "success" | "warning" | "destructive" | "secondary" {
  switch (status) {
    case "success":
      return "success";
    case "unverified":
      return "warning";
    case "failed":
    case "locked":
      return "destructive";
    default:
      return "secondary";
  }
}

export function LoginHistoryPanel() {
  const [items, setItems] = React.useState<LoginActivityItem[]>([]);
  const [meta, setMeta] = React.useState<PaginationMeta | null>(null);
  const [page, setPage] = React.useState(1);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadHistory = React.useCallback(async (targetPage: number) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await fetchLoginHistory(targetPage, 12);
      setItems(result.items);
      setMeta(result.meta);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load login history.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadHistory(page);
  }, [page, loadHistory]);

  return (
    <DashboardCard
      title="Login History"
      description="Audit trail of successful sign-ins, failed attempts, lockouts, and verification checks."
      headerAction={
        <Button variant="outline" size="sm" onClick={() => void loadHistory(page)}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      }
      contentClassName="p-0"
      footer={
        meta && meta.totalPages > 1 ? (
          <div className="flex w-full items-center justify-between">
            <span>
              Page {meta.page} of {meta.totalPages} ({meta.total} total events)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ) : undefined
      }
    >
      {isLoading ? (
        <div className="p-6">
          <LoadingState variant="lines" count={5} />
        </div>
      ) : error ? (
        <div className="p-6">
          <Alert variant="destructive">
            <AlertTitle>Unable to load login history</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </div>
      ) : items.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={<History className="h-5 w-5" />}
            title="No login events recorded"
            description="Sign-in activity will appear here as your account is accessed."
          />
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Status</TableHead>
              <TableHead>Device & Browser</TableHead>
              <TableHead className="hidden md:table-cell">IP Address</TableHead>
              <TableHead className="hidden sm:table-cell">Details</TableHead>
              <TableHead className="text-right">Timestamp</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell>
                  <Badge variant={getStatusVariant(entry.status)} className="capitalize">
                    {entry.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <p className="text-sm font-medium text-foreground">{entry.deviceName}</p>
                  <p className="text-xs text-muted-foreground">
                    {entry.browser} · {entry.os}
                  </p>
                </TableCell>
                <TableCell className="hidden md:table-cell font-mono text-xs text-muted-foreground">
                  {entry.ipAddress}
                </TableCell>
                <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                  {entry.failureReason ? entry.failureReason.replaceAll("_", " ") : "Authenticated"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs text-muted-foreground">
                  {formatTimestamp(entry.createdAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </DashboardCard>
  );
}
