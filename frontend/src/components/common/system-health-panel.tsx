"use client";

import * as React from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Database,
  Mail,
  RefreshCw,
  Server,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import {
  AppButton,
  DashboardCard,
  EmptyState,
  LoadingState,
  StatCard,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ChartContainer, ChartTooltipCard, type ChartConfig } from "@/components/ui/chart";
import { useBackendHealth } from "@/hooks/use-backend-health";
import { publicEnv } from "@/lib/env";
import { formatTimestamp, formatUptime } from "@/lib/utils";
import type { DatabaseConnectionState } from "@/types";

const latencyChartConfig: ChartConfig = {
  latencyMs: {
    label: "Response Latency",
    color: "hsl(var(--chart-1))",
  },
};

function getDbBadgeVariant(
  state: DatabaseConnectionState
): "success" | "warning" | "destructive" | "secondary" {
  switch (state) {
    case "connected":
      return "success";
    case "connecting":
    case "disconnecting":
      return "warning";
    case "disconnected":
      return "destructive";
    case "unconfigured":
    default:
      return "secondary";
  }
}

export function SystemHealthPanel() {
  const { data, error, isLoading, isRefreshing, samples, refresh } = useBackendHealth();

  const handleRefresh = async () => {
    await refresh();
    toast.info("Health check executed", {
      description: `Queried ${publicEnv.apiUrl}/health`,
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <LoadingState variant="cards" count={4} />
        <LoadingState variant="panel" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error ? (
        <Alert variant="destructive">
          <WifiOff className="h-4 w-4" />
          <AlertTitle>Backend API Unreachable</AlertTitle>
          <AlertDescription className="mt-1 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {error.message} (Code: <code className="font-mono text-xs">{error.code}</code>)
            </span>
            <AppButton
              variant="outline"
              size="sm"
              loading={isRefreshing}
              loadingText="Retrying"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void handleRefresh()}
            >
              Retry Connection
            </AppButton>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="API Service"
          value={
            data ? (
              data.report.status === "healthy" ? (
                "Operational"
              ) : (
                "Degraded"
              )
            ) : (
              "Offline"
            )
          }
          tone={
            !data ? "destructive" : data.report.status === "healthy" ? "success" : "warning"
          }
          icon={<Server className="h-4 w-4" />}
          badge={
            data ? (
              <Badge variant={data.report.status === "healthy" ? "success" : "warning"}>
                {data.report.status === "healthy" ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <AlertCircle className="h-3 w-3" />
                )}
                HTTP {data.httpStatus}
              </Badge>
            ) : (
              <Badge variant="destructive">Disconnected</Badge>
            )
          }
          description={
            data
              ? `${data.report.service} · ${data.report.environment} · Uptime ${formatUptime(data.report.uptimeSeconds)}`
              : `Target: ${publicEnv.apiUrl}/health`
          }
        />

        <StatCard
          label="MongoDB"
          value={
            data
              ? data.report.database.state.charAt(0).toUpperCase() +
                data.report.database.state.slice(1)
              : "Unknown"
          }
          tone={
            data?.report.database.state === "connected"
              ? "success"
              : data?.report.database.state === "disconnected"
                ? "destructive"
                : "default"
          }
          icon={<Database className="h-4 w-4" />}
          badge={
            data ? (
              <Badge variant={getDbBadgeVariant(data.report.database.state)}>
                {data.report.database.configured ? "URI Set" : "Awaiting URI"}
              </Badge>
            ) : null
          }
          description={
            data?.report.database.state === "connected"
              ? `${data.report.database.host ?? "localhost"}/${data.report.database.database ?? "prepora"}`
              : "Configure MONGODB_URI in backend/.env to connect."
          }
        />

        <StatCard
          label={
            data?.report.services.ai.provider === "groq" ? "Groq AI Layer" : "Gemini AI Layer"
          }
          value={data?.report.services.ai.configured ? "Configured" : "Not Set"}
          tone={data?.report.services.ai.configured ? "primary" : "default"}
          icon={<Sparkles className="h-4 w-4" />}
          badge={
            data ? (
              <Badge variant={data.report.services.ai.configured ? "accent" : "secondary"}>
                Server-side
              </Badge>
            ) : null
          }
          description={
            data
              ? `Model: ${data.report.services.ai.model}`
              : "Key remains strictly inside backend environment."
          }
        />

        <StatCard
          label="Email Transport"
          value={data?.report.services.email.configured ? "Configured" : "Standby"}
          tone={data?.report.services.email.configured ? "success" : "default"}
          icon={<Mail className="h-4 w-4" />}
          badge={
            data ? (
              <Badge variant="outline">Nodemailer</Badge>
            ) : null
          }
          description={
            data?.report.services.email.configured
              ? "SMTP environment variables detected."
              : "Optional until authentication workflows are enabled."
          }
        />
      </div>

      <DashboardCard
        title="Live Health-Check Latency"
        description="Actual round-trip response time (ms) measured by calling GET /api/v1/health from this browser session."
        headerAction={
          <AppButton
            variant="outline"
            size="sm"
            loading={isRefreshing}
            loadingText="Checking"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void handleRefresh()}
          >
            Ping /health
          </AppButton>
        }
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <span>Endpoint: {publicEnv.apiUrl}/health</span>
            <span>
              {data ? `Last checked: ${formatTimestamp(data.report.timestamp)}` : "No successful ping yet"}
            </span>
          </div>
        }
      >
        {samples.length > 0 ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-primary" />
                Latest latency:{" "}
                <strong className="font-mono text-foreground">
                  {samples[samples.length - 1]?.latencyMs} ms
                </strong>
              </span>
              <span>Samples recorded: {samples.length}</span>
            </div>
            <ChartContainer config={latencyChartConfig} className="h-52">
              <AreaChart data={samples} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="preporaLatencyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis
                  dataKey="time"
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="ms"
                />
                <Tooltip content={<ChartTooltipCard valueSuffix=" ms" />} />
                <Area
                  type="monotone"
                  dataKey="latencyMs"
                  name="Latency"
                  stroke="hsl(var(--chart-1))"
                  strokeWidth={2}
                  fill="url(#preporaLatencyFill)"
                  dot={{ r: 3, fill: "hsl(var(--chart-1))" }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ChartContainer>
          </div>
        ) : (
          <EmptyState
            icon={<Activity className="h-5 w-5" />}
            title="No health samples recorded"
            description="Start the Express backend server and click Ping /health to record live response latency measurements."
          />
        )}
      </DashboardCard>
    </div>
  );
}
