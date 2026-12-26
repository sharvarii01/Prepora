"use client";

import * as React from "react";
import { ResponsiveContainer } from "recharts";
import { cn } from "@/lib/utils";

export interface ChartConfig {
  [key: string]: {
    label: string;
    color: string;
  };
}

interface ChartContextValue {
  config: ChartConfig;
}

const ChartContext = React.createContext<ChartContextValue | null>(null);

export function useChartConfig(): ChartConfig {
  const ctx = React.useContext(ChartContext);
  if (!ctx) {
    throw new Error("useChartConfig must be used inside a ChartContainer");
  }
  return ctx.config;
}

interface ChartContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  config: ChartConfig;
  children: React.ReactElement;
}

export function ChartContainer({ config, className, children, style, ...props }: ChartContainerProps) {
  const cssVariables = React.useMemo(() => {
    const vars: Record<string, string> = {};
    for (const [key, value] of Object.entries(config)) {
      vars[`--color-${key}`] = value.color;
    }
    return vars as React.CSSProperties;
  }, [config]);

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        className={cn("w-full text-xs", className)}
        style={{ ...cssVariables, ...style }}
        {...props}
      >
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
}

interface TooltipPayloadEntry {
  dataKey?: string | number;
  name?: string;
  value?: number | string;
  color?: string;
}

interface ChartTooltipCardProps {
  active?: boolean;
  label?: string;
  payload?: TooltipPayloadEntry[];
  valueSuffix?: string;
}

export function ChartTooltipCard({
  active,
  label,
  payload,
  valueSuffix = "",
}: ChartTooltipCardProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-elevated">
      {label ? <p className="mb-1.5 font-medium text-foreground">{label}</p> : null}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={String(entry.dataKey ?? idx)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color ?? "hsl(var(--primary))" }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-medium text-foreground">
              {entry.value}
              {valueSuffix}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
