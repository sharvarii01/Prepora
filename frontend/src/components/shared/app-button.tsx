"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

export interface AppButtonProps extends ButtonProps {
  loading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const AppButton = React.forwardRef<HTMLButtonElement, AppButtonProps>(
  (
    { loading = false, loadingText, leftIcon, rightIcon, disabled, children, ...props },
    ref
  ) => {
    return (
      <Button ref={ref} disabled={disabled || loading} aria-busy={loading} {...props}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : leftIcon}
        <span>{loading && loadingText ? loadingText : children}</span>
        {!loading ? rightIcon : null}
      </Button>
    );
  }
);
AppButton.displayName = "AppButton";
