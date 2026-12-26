"use client";

import * as React from "react";
import { ApiClientError } from "@/services/api";
import {
  fetchCurrentUser,
  logoutAccount,
} from "@/services/auth.service";
import type { AuthUser } from "@/types";

interface AuthContextValue {
  user: AuthUser | null;
  sessionId: string | null;
  permissions: string[];
  isLoading: boolean;
  isAuthenticated: boolean;
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (permissions: string[]) => boolean;
  hasRole: (role: string) => boolean;
  getDefaultDashboardPath: () => string;
  setSession: (user: AuthUser, sessionId: string, permissions?: string[]) => void;
  clearSession: () => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [sessionId, setSessionId] = React.useState<string | null>(null);
  const [permissions, setPermissions] = React.useState<string[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  const loadUser = React.useCallback(async () => {
    try {
      // apiRequest() transparently rotates expired access cookies via /auth/refresh once
      const current = await fetchCurrentUser();
      setUser(current.user);
      setSessionId(current.sessionId);
      setPermissions(current.permissions ?? []);
    } catch (error) {
      if (error instanceof ApiClientError && error.statusCode === 401) {
        setUser(null);
        setSessionId(null);
        setPermissions([]);
      } else {
        setUser(null);
        setSessionId(null);
        setPermissions([]);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadUser();
  }, [loadUser]);

  const setSession = React.useCallback(
    (nextUser: AuthUser, nextSessionId: string, nextPermissions: string[] = []) => {
      setUser(nextUser);
      setSessionId(nextSessionId);
      setPermissions(nextPermissions);
    },
    []
  );

  const clearSession = React.useCallback(() => {
    setUser(null);
    setSessionId(null);
    setPermissions([]);
  }, []);

  const logout = React.useCallback(async () => {
    try {
      await logoutAccount();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const permissionSet = React.useMemo(() => new Set(permissions), [permissions]);

  const hasPermission = React.useCallback(
    (permission: string) => permissionSet.has(permission),
    [permissionSet]
  );

  const hasAnyPermission = React.useCallback(
    (required: string[]) => required.some((perm) => permissionSet.has(perm)),
    [permissionSet]
  );

  const hasRole = React.useCallback(
    (role: string) => user?.role.toLowerCase() === role.toLowerCase(),
    [user]
  );

  const getDefaultDashboardPath = React.useCallback(() => {
    if (permissionSet.has("dashboard:admin")) return "/admin";
    if (permissionSet.has("dashboard:mentor")) return "/mentor";
    if (permissionSet.has("dashboard:student")) return "/dashboard";
    return "/security";
  }, [permissionSet]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      sessionId,
      permissions,
      isLoading,
      isAuthenticated: Boolean(user),
      hasPermission,
      hasAnyPermission,
      hasRole,
      getDefaultDashboardPath,
      setSession,
      clearSession,
      refreshUser: loadUser,
      logout,
    }),
    [
      user,
      sessionId,
      permissions,
      isLoading,
      hasPermission,
      hasAnyPermission,
      hasRole,
      getDefaultDashboardPath,
      setSession,
      clearSession,
      loadUser,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
