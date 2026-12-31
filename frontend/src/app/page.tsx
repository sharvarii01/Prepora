"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { BrandLogo } from "@/components/common/brand-logo";
import { useAuth } from "@/context/auth-context";

export default function HomePage() {
  const router = useRouter();
  const { isAuthenticated, isLoading, hasPermission } = useAuth();

  React.useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }

    const destination = hasPermission("dashboard:admin")
      ? "/admin"
      : hasPermission("dashboard:mentor")
        ? "/mentor"
        : hasPermission("dashboard:student")
          ? "/dashboard"
          : "/security";

    router.replace(destination);
  }, [isAuthenticated, isLoading, hasPermission, router]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4">
      <BrandLogo showTagline href="" />
      <Loader2 className="h-5 w-5 animate-spin text-primary" aria-label="Loading workspace" />
    </div>
  );
}
