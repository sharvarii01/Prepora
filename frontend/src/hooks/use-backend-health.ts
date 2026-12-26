"use client";

import * as React from "react";
import { fetchBackendHealth, type HealthCheckResult } from "@/services/health.service";
import { ApiClientError } from "@/services/api";

export interface HealthLatencySample {
  time: string;
  latencyMs: number;
}

export interface UseBackendHealthReturn {
  data: HealthCheckResult | null;
  error: ApiClientError | null;
  isLoading: boolean;
  isRefreshing: boolean;
  samples: HealthLatencySample[];
  refresh: () => Promise<void>;
}

const MAX_SAMPLES = 12;

export function useBackendHealth(): UseBackendHealthReturn {
  const [data, setData] = React.useState<HealthCheckResult | null>(null);
  const [error, setError] = React.useState<ApiClientError | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [samples, setSamples] = React.useState<HealthLatencySample[]>([]);

  const checkHealth = React.useCallback(async (isInitial: boolean) => {
    if (isInitial) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }

    try {
      const result = await fetchBackendHealth();
      setData(result);
      setError(null);
      const label = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setSamples((prev) => [...prev.slice(-(MAX_SAMPLES - 1)), { time: label, latencyMs: result.latencyMs }]);
    } catch (err) {
      setData(null);
      if (err instanceof ApiClientError) {
        setError(err);
      } else {
        setError(
          new ApiClientError(
            err instanceof Error ? err.message : "Failed to verify backend connectivity",
            0,
            "UNKNOWN_ERROR"
          )
        );
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    void checkHealth(true);
  }, [checkHealth]);

  const refresh = React.useCallback(async () => {
    await checkHealth(false);
  }, [checkHealth]);

  return { data, error, isLoading, isRefreshing, samples, refresh };
}
