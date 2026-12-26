"use client";

import { CheckCircle2, Circle } from "lucide-react";
import { evaluatePassword } from "@/lib/password-policy";
import { cn } from "@/lib/utils";

interface PasswordStrengthMeterProps {
  password: string;
}

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  if (!password) return null;

  const { rules, score, strengthLabel } = evaluatePassword(password);
  const percent = (score / rules.length) * 100;

  const barColor =
    score <= 2
      ? "bg-destructive"
      : score === 3
        ? "bg-warning"
        : score === 4
          ? "bg-primary"
          : "bg-success";

  return (
    <div className="space-y-2.5 rounded-lg border border-border bg-muted/30 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-muted-foreground">Password strength</span>
        <span
          className={cn(
            "font-semibold",
            score <= 2 && "text-destructive",
            score === 3 && "text-warning-foreground dark:text-warning",
            score === 4 && "text-primary",
            score === 5 && "text-success"
          )}
        >
          {strengthLabel}
        </span>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={cn("h-full transition-all duration-300", barColor)}
          style={{ width: `${percent}%` }}
        />
      </div>

      <ul className="grid gap-1 sm:grid-cols-2">
        {rules.map((rule) => (
          <li
            key={rule.id}
            className={cn(
              "flex items-center gap-1.5 text-[11px]",
              rule.passed ? "text-success" : "text-muted-foreground"
            )}
          >
            {rule.passed ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0 opacity-60" />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
