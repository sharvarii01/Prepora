"use client";

import * as React from "react";
import { useAuth } from "@/context/auth-context";

interface PermissionGateProps {
  permission?: string;
  anyOf?: string[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Dynamic UI permission wrapper. Controls rendering ONLY for UX;
 * every underlying operation is strictly re-validated server-side.
 */
export function PermissionGate({
  permission,
  anyOf,
  fallback = null,
  children,
}: PermissionGateProps) {
  const { hasPermission, hasAnyPermission } = useAuth();

  if (permission && !hasPermission(permission)) {
    return <>{fallback}</>;
  }

  if (anyOf && anyOf.length > 0 && !hasAnyPermission(anyOf)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
