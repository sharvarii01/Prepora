"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, FileText, RefreshCw } from "lucide-react";
import { DashboardCard, EmptyState, LoadingState } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { fetchAuditLogs } from "@/services/rbac.service";
import type { AuditLogRecord, PaginationMeta } from "@/types";

export function AuditLogsPanel() {
  const [logs, setLogs] = React.useState<AuditLogRecord[]>([]);
  const [meta, setMeta] = React.useState<PaginationMeta | null>(null);
  const [outcome, setOutcome] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadLogs = React.useCallback(async (targetPage: number, targetOutcome: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await fetchAuditLogs({ page: targetPage, limit: 15, outcome: targetOutcome });
      setLogs(result.items);
      setMeta(result.meta);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load audit logs.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadLogs(page, outcome);
  }, [page, outcome, loadLogs]);

  return (
    <DashboardCard
      title="Audit Logs"
      description="Immutable record of sensitive role changes, mentor assignments, account status updates, and denied access attempts."
      headerAction={
        <div className="flex items-center gap-2">
          <Select
            value={outcome}
            onValueChange={(value) => {
              setPage(1);
              setOutcome(value);
            }}
          >
            <SelectTrigger className="h-8 w-36 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All outcomes</SelectItem>
              <SelectItem value="success">Success</SelectItem>
              <SelectItem value="denied">Denied</SelectItem>
              <SelectItem value="failure">Failure</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => void loadLogs(page, outcome)}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      }
      contentClassName="p-0"
      footer={
        meta && meta.totalPages > 1 ? (
          <div className="flex w-full items-center justify-between">
            <span>
              Page {meta.page} of {meta.totalPages} ({meta.total} events)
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
            <AlertTitle>Unable to load audit logs</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </div>
      ) : logs.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No audit events found"
            description="Administrative actions and denied access attempts will appear here."
          />
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Outcome</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead className="hidden md:table-cell">Resource</TableHead>
              <TableHead className="hidden lg:table-cell">IP</TableHead>
              <TableHead className="text-right">Timestamp</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((log) => (
              <TableRow key={log.id}>
                <TableCell>
                  <Badge
                    variant={
                      log.outcome === "success"
                        ? "success"
                        : log.outcome === "denied"
                          ? "destructive"
                          : "warning"
                    }
                    className="capitalize"
                  >
                    {log.outcome}
                  </Badge>
                </TableCell>
                <TableCell className="font-mono text-xs text-foreground">{log.action}</TableCell>
                <TableCell>
                  <p className="text-xs font-medium text-foreground">{log.actorEmail}</p>
                  <p className="text-[11px] text-muted-foreground capitalize">{log.actorRole}</p>
                </TableCell>
                <TableCell className="hidden md:table-cell font-mono text-xs text-muted-foreground">
                  {log.resourceType}
                  {log.resourceId ? `:${log.resourceId.slice(0, 12)}` : ""}
                </TableCell>
                <TableCell className="hidden lg:table-cell font-mono text-xs text-muted-foreground">
                  {log.ipAddress}
                </TableCell>
                <TableCell className="text-right font-mono text-xs text-muted-foreground">
                  {formatTimestamp(log.createdAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </DashboardCard>
  );
}
