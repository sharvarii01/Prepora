import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface LoadingStateProps {
  variant?: "cards" | "lines" | "panel";
  count?: number;
  className?: string;
}

export function LoadingState({ variant = "lines", count = 3, className }: LoadingStateProps) {
  if (variant === "cards") {
    return (
      <div
        className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-4", className)}
        role="status"
        aria-label="Loading content"
      >
        {Array.from({ length: count }).map((_, idx) => (
          <div key={idx} className="rounded-xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-8 w-8 rounded-lg" />
            </div>
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-3 w-36" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === "panel") {
    return (
      <div
        className={cn("rounded-xl border border-border bg-card p-6 space-y-4", className)}
        role="status"
        aria-label="Loading panel"
      >
        <div className="space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-32 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)} role="status" aria-label="Loading">
      {Array.from({ length: count }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={cn("h-4", idx === count - 1 ? "w-2/3" : "w-full")}
        />
      ))}
    </div>
  );
}
