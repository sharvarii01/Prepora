import * as React from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface DashboardCardProps {
  title?: string;
  description?: string;
  headerAction?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

export function DashboardCard({
  title,
  description,
  headerAction,
  footer,
  children,
  className,
  contentClassName,
}: DashboardCardProps) {
  const hasHeader = Boolean(title || description || headerAction);

  return (
    <Card className={cn("flex flex-col", className)}>
      {hasHeader ? (
        <CardHeader className="flex flex-col gap-3 space-y-0 pb-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="space-y-1 min-w-0">
            {title ? <CardTitle className="text-base">{title}</CardTitle> : null}
            {description ? <CardDescription>{description}</CardDescription> : null}
          </div>
          {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
        </CardHeader>
      ) : null}
      <CardContent className={cn(!hasHeader && "pt-6", "flex-1", contentClassName)}>
        {children}
      </CardContent>
      {footer ? (
        <CardFooter className="border-t border-border pt-4 text-xs text-muted-foreground">
          {footer}
        </CardFooter>
      ) : null}
    </Card>
  );
}
