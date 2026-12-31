"use client";

import { usePathname } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { WorkspaceShell } from "@/components/layout/workspace-shell";

const WORKSPACE_PREFIXES = [
  "/dashboard",
  "/interviews",
  "/recruiter",
  "/readiness",
  "/challenges",
  "/mentor",
  "/admin",
  "/security",
  "/sessions",
  "/login-history",
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname === "/" || pathname === "/login") {
    return (
      <div className="relative min-h-screen overflow-x-clip bg-background text-foreground">
        {children}
      </div>
    );
  }

  const isWorkspaceRoute = WORKSPACE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isWorkspaceRoute) {
    return <WorkspaceShell>{children}</WorkspaceShell>;
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-background text-foreground">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
