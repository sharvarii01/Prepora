"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BarChart3,
  BrainCircuit,
  Building2,
  ChevronDown,
  Clock,
  History,
  LayoutGrid,
  LogOut,
  Menu,
  MonitorSmartphone,
  Plus,
  Shield,
  ShieldCheck,
  Target,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/common/brand-logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useAuth } from "@/context/auth-context";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  permission?: string;
  activeMatch?: (pathname: string) => boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function getWorkspaceLabel(role?: string): { title: string; letter: string } {
  if (role === "administrator") {
    return { title: "Admin Workspace", letter: "A" };
  }
  if (role === "mentor") {
    return { title: "Mentor Workspace", letter: "M" };
  }
  return { title: "Student Workspace", letter: "S" };
}

function getBreadcrumbLabel(pathname: string): string {
  if (pathname === "/dashboard") return "Overview";
  if (pathname.startsWith("/interviews/")) return "Interview Session";
  if (pathname === "/interviews") return "Interviews";
  if (pathname === "/recruiter/history") return "Simulation History";
  if (pathname.startsWith("/recruiter/")) return "Simulation Session";
  if (pathname === "/recruiter") return "Recruiter Simulator";
  if (pathname === "/readiness") return "Placement Readiness";
  if (pathname === "/challenges/leaderboard") return "Leaderboard";
  if (pathname === "/challenges/achievements") return "Achievements";
  if (pathname.startsWith("/challenges/")) return "Challenge";
  if (pathname === "/challenges") return "Peer Challenge Arena";
  if (pathname === "/mentor") return "Mentor Hub";
  if (pathname === "/admin") return "Admin Console";
  if (pathname === "/security") return "Account Security";
  if (pathname === "/sessions") return "Active Sessions";
  if (pathname === "/login-history") return "Login History";
  return "Overview";
}

function buildNavGroups(hasPermission: (key: string) => boolean): NavGroup[] {
  const groups: NavGroup[] = [];

  const preparationItems: NavItem[] = [
    {
      label: "Overview",
      href: "/dashboard",
      icon: LayoutGrid,
      exact: true,
      permission: "dashboard:student",
    },
    {
      label: "Interviews",
      href: "/interviews",
      icon: BrainCircuit,
      permission: "interview:read",
    },
    {
      label: "Recruiter",
      href: "/recruiter",
      icon: Building2,
      permission: "simulation:access",
      activeMatch: (p: string) =>
        p === "/recruiter" || (p.startsWith("/recruiter/") && !p.startsWith("/recruiter/history")),
    },
    {
      label: "Readiness",
      href: "/readiness",
      icon: Target,
      permission: "readiness:track",
    },
    {
      label: "Arena",
      href: "/challenges",
      icon: Trophy,
      permission: "challenge:participate",
      activeMatch: (p: string) =>
        p === "/challenges" ||
        (p.startsWith("/challenges/") &&
          !p.startsWith("/challenges/leaderboard") &&
          !p.startsWith("/challenges/achievements")),
    },
  ].filter((item) => !item.permission || hasPermission(item.permission));

  if (preparationItems.length > 0) {
    groups.push({ label: "Preparation", items: preparationItems });
  }

  const progressItems: NavItem[] = [
    {
      label: "Leaderboard",
      href: "/challenges/leaderboard",
      icon: BarChart3,
      permission: "challenge:participate",
    },
    {
      label: "Achievements",
      href: "/challenges/achievements",
      icon: Award,
      permission: "challenge:participate",
    },
    {
      label: "Sim History",
      href: "/recruiter/history",
      icon: History,
      permission: "simulation:access",
    },
  ].filter((item) => !item.permission || hasPermission(item.permission));

  if (progressItems.length > 0) {
    groups.push({ label: "Progress", items: progressItems });
  }

  const managementItems: NavItem[] = [
    {
      label: "Mentor Hub",
      href: "/mentor",
      icon: Users,
      permission: "dashboard:mentor",
    },
    {
      label: "Admin Console",
      href: "/admin",
      icon: Shield,
      permission: "dashboard:admin",
    },
  ].filter((item) => !item.permission || hasPermission(item.permission));

  if (managementItems.length > 0) {
    groups.push({ label: "Management", items: managementItems });
  }

  groups.push({
    label: "Account",
    items: [
      { label: "Security", href: "/security", icon: ShieldCheck },
      { label: "Sessions", href: "/sessions", icon: MonitorSmartphone },
      { label: "Login History", href: "/login-history", icon: Clock },
    ],
  });

  return groups;
}

function SidebarContent({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const { user, hasPermission, logout } = useAuth();
  const navGroups = React.useMemo(() => buildNavGroups(hasPermission), [hasPermission]);
  const workspace = getWorkspaceLabel(user?.role);

  const handleLogout = async () => {
    onNavigate?.();
    await logout();
    toast.success("Signed out successfully.");
    router.push("/login");
  };

  return (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div className="px-4 pb-3 pt-4">
        <div onClick={onNavigate}>
          <BrandLogo href="/" />
        </div>
        <p className="mt-1 pl-[42px] text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
          Career Platform
        </p>
      </div>

      {/* Role Workspace Pill */}
      <div className="px-3 pb-4">
        <div className="flex items-center gap-2.5 rounded-lg border border-border/80 bg-background/80 px-2.5 py-2 shadow-sm">
          <span
            aria-hidden="true"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary text-[11px] font-bold text-primary-foreground"
          >
            {workspace.letter}
          </span>
          <span className="truncate text-xs font-semibold text-foreground">
            {workspace.title}
          </span>
        </div>
      </div>

      {/* Scrollable Navigation Groups */}
      <ScrollArea className="flex-1 px-3">
        <nav className="space-y-5 pb-4" aria-label="Workspace navigation">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground/80">
                {group.label}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.activeMatch
                  ? item.activeMatch(pathname)
                  : item.exact
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Button
                    key={item.href}
                    asChild
                    variant="ghost"
                    className={cn(
                      "h-9 w-full justify-start gap-2.5 rounded-lg px-2.5 text-sm font-medium",
                      isActive
                        ? "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                        : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                    )}
                  >
                    <Link href={item.href} onClick={onNavigate}>
                      <Icon
                        className={cn("h-4 w-4 shrink-0", isActive ? "text-primary" : "opacity-80")}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </Button>
                );
              })}
            </div>
          ))}
        </nav>
      </ScrollArea>

      {/* Bottom User Card */}
      {user ? (
        <div>
          <Separator />
          <div className="p-3">
            <div className="flex items-center gap-2.5 rounded-lg border border-border/80 bg-background/80 p-2">
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback className="text-xs font-semibold">
                  {getInitials(user.fullName)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">{user.fullName}</p>
                <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => void handleLogout()}
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { hasPermission } = useAuth();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const pageLabel = getBreadcrumbLabel(pathname);

  const quickActions = React.useMemo(() => {
    const actions: Array<{ label: string; href: string; icon: LucideIcon }> = [];
    if (hasPermission("interview:create") || hasPermission("interview:read")) {
      actions.push({ label: "Adaptive Interview", href: "/interviews", icon: BrainCircuit });
    }
    if (hasPermission("simulation:access")) {
      actions.push({ label: "Company Simulation", href: "/recruiter", icon: Building2 });
    }
    if (hasPermission("readiness:track")) {
      actions.push({ label: "Resume & Readiness", href: "/readiness", icon: Target });
    }
    if (hasPermission("challenge:participate")) {
      actions.push({ label: "Peer Challenge", href: "/challenges", icon: Trophy });
    }
    return actions;
  }, [hasPermission]);

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-border/80 bg-card/60 lg:block">
        <SidebarContent pathname={pathname} />
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border/80 bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 shrink-0 lg:hidden"
                  aria-label="Open workspace sidebar"
                >
                  <Menu className="h-4 w-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[82vw] max-w-[17rem] p-0">
                <SheetHeader className="sr-only">
                  <SheetTitle>Workspace Navigation</SheetTitle>
                  <SheetDescription>Navigate PREPORA modules and account settings.</SheetDescription>
                </SheetHeader>
                <SidebarContent
                  pathname={pathname}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>

            <Breadcrumb>
              <BreadcrumbList className="flex-nowrap">
                <BreadcrumbItem className="hidden sm:inline-flex">
                  <BreadcrumbLink asChild>
                    <Link href="/dashboard">Workspace</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden sm:inline-flex" />
                <BreadcrumbItem className="min-w-0">
                  <BreadcrumbPage className="truncate font-semibold">{pageLabel}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            {quickActions.length > 0 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" className="h-8 gap-1.5 px-3 text-xs font-medium">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>New</span>
                    <ChevronDown className="h-3 w-3 opacity-80" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  {quickActions.map((action) => {
                    const Icon = action.icon;
                    return (
                      <DropdownMenuItem key={action.href} asChild>
                        <Link href={action.href}>
                          <Icon className="h-4 w-4" />
                          <span>{action.label}</span>
                        </Link>
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        </header>

        {/* Page Content */}
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
