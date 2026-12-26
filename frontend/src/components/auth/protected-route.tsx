"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { LoadingState, PageContainer } from "@/components/shared";
import { useAuth } from "@/context/auth-context";

interface ProtectedRouteProps {
  requiredPermissions?: string[];
  requiredAnyPermissions?: string[];
  children: React.ReactNode;
}

export function ProtectedRoute({
  requiredPermissions,
  requiredAnyPermissions,
  children,
}: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading, hasPermission, hasAnyPermission } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isAuthorized = React.useMemo(() => {
    if (!isAuthenticated) return false;
    if (requiredPermissions && !requiredPermissions.every((p) => hasPermission(p))) {
      return false;
    }
    if (
      requiredAnyPermissions &&
      requiredAnyPermissions.length > 0 &&
      !hasAnyPermission(requiredAnyPermissions)
    ) {
      return false;
    }
    return true;
  }, [isAuthenticated, requiredPermissions, requiredAnyPermissions, hasPermission, hasAnyPermission]);

  React.useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      const next = encodeURIComponent(pathname || "/security");
      router.replace(`/login?next=${next}`);
      return;
    }
    if (user?.isPasswordExpired && pathname !== "/security") {
      router.replace("/security?expired=1");
      return;
    }
    if (!isAuthorized) {
      router.replace("/unauthorized");
    }
  }, [isLoading, isAuthenticated, isAuthorized, user?.isPasswordExpired, pathname, router]);

  if (isLoading || !isAuthenticated || !isAuthorized) {
    return (
      <PageContainer className="py-12 space-y-6">
        <LoadingState variant="lines" count={2} className="max-w-sm" />
        <LoadingState variant="panel" />
      </PageContainer>
    );
  }

  return <>{children}</>;
}
