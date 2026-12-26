"use client";

import * as React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { AppButton, PageContainer } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[PREPORA UI Error]", error);
  }, [error]);

  return (
    <PageContainer size="narrow" className="py-20">
      <Alert variant="destructive" className="p-6">
        <AlertTriangle className="h-5 w-5" />
        <AlertTitle className="text-base font-semibold">Something went wrong</AlertTitle>
        <AlertDescription className="mt-2 space-y-4">
          <p>{error.message || "An unexpected error occurred while rendering this page."}</p>
          {error.digest ? (
            <p className="font-mono text-xs opacity-80">Reference ID: {error.digest}</p>
          ) : null}
          <div>
            <AppButton
              variant="outline"
              size="sm"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={reset}
            >
              Try Again
            </AppButton>
          </div>
        </AlertDescription>
      </Alert>
    </PageContainer>
  );
}
