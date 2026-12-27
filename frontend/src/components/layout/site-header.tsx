"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  History,
  LogOut,
  Menu,
  MonitorSmartphone,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/common/brand-logo";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { PageContainer } from "@/components/shared/page-container";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { BRAND, NAV_ITEMS } from "@/constants/app";
import { useAuth } from "@/context/auth-context";
import { cn } from "@/lib/utils";

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, hasPermission, logout } = useAuth();
  const [open, setOpen] = React.useState(false);

  const roleNavItems = React.useMemo(() => {
    const items: Array<{ label: string; href: string; description: string }> = [];
    if (hasPermission("dashboard:student")) {
      items.push({ label: "Dashboard", href: "/dashboard", description: "Student preparation workspace" });
    }
    if (hasPermission("interview:read")) {
      items.push({ label: "Interviews", href: "/interviews", description: "Adaptive AI interview studio" });
    }
    if (hasPermission("simulation:access")) {
      items.push({ label: "Recruiter", href: "/recruiter", description: "Company interview simulator" });
    }
    if (hasPermission("readiness:track")) {
      items.push({ label: "Readiness", href: "/readiness", description: "Placement readiness & roadmap" });
    }
    if (hasPermission("challenge:participate")) {
      items.push({ label: "Arena", href: "/challenges", description: "Peer Challenge Arena & leaderboards" });
    }
    if (hasPermission("dashboard:mentor")) {
      items.push({ label: "Mentor", href: "/mentor", description: "Assigned students workspace" });
    }
    if (hasPermission("dashboard:admin")) {
      items.push({ label: "Admin", href: "/admin", description: "RBAC & platform console" });
    }
    return items;
  }, [hasPermission]);

  const handleLogout = async () => {
    await logout();
    toast.success("Signed out successfully.");
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md">
      <PageContainer size="wide" className="flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <BrandLogo />
          <Badge variant="outline" className="hidden xl:inline-flex font-mono text-[11px] font-medium">
            {BRAND.version}
          </Badge>
        </div>

        {/* Desktop navigation (lg+ so tablets use clean drawer instead of crowding) */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}
          {roleNavItems.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}
          {isAuthenticated ? (
            <Link
              href="/security"
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                pathname.startsWith("/security") ||
                  pathname.startsWith("/sessions") ||
                  pathname.startsWith("/login-history")
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              Security
            </Link>
          ) : null}
        </nav>

        <div className="flex items-center gap-2">
          {!isLoading && isAuthenticated && user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-9 gap-2 px-2">
                  <Avatar className="h-7 w-7">
                    <AvatarFallback>{getInitials(user.fullName)}</AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline-block text-sm font-medium max-w-[120px] truncate">
                    {user.fullName}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-semibold text-foreground">{user.fullName}</p>
                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                    <Badge variant="outline" className="w-fit mt-1 capitalize text-[10px]">
                      {user.role}
                    </Badge>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/security">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Account Security</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/sessions">
                    <MonitorSmartphone className="h-4 w-4" />
                    <span>Active Sessions</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/login-history">
                    <History className="h-4 w-4" />
                    <span>Login History</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void handleLogout()} className="text-destructive focus:text-destructive">
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : !isLoading ? (
            <div className="hidden sm:flex items-center gap-2">
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Sign In</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register">Create Account</Link>
              </Button>
            </div>
          ) : null}

          <ThemeToggle />

          {/* Mobile & Tablet navigation drawer */}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[88vw] max-w-sm overflow-y-auto">
              <SheetHeader>
                <SheetTitle>
                  <BrandLogo showTagline href="/" />
                </SheetTitle>
                <SheetDescription className="pt-2">
                  Navigate PREPORA workspace and account security.
                </SheetDescription>
              </SheetHeader>
              <nav className="mt-6 flex flex-col gap-2" aria-label="Mobile navigation">
                {NAV_ITEMS.map((item) => {
                  const isActive =
                    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex flex-col rounded-lg border px-3.5 py-3 transition-colors",
                        isActive
                          ? "border-primary/30 bg-primary/5 text-primary"
                          : "border-transparent hover:bg-secondary"
                      )}
                    >
                      <span className="text-sm font-medium text-foreground">{item.label}</span>
                      <span className="text-xs text-muted-foreground">{item.description}</span>
                    </Link>
                  );
                })}

                {isAuthenticated ? (
                  <>
                    {roleNavItems.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className="rounded-lg border border-transparent px-3.5 py-2.5 text-sm font-medium hover:bg-secondary"
                      >
                        {item.label}
                      </Link>
                    ))}
                    <Link
                      href="/security"
                      onClick={() => setOpen(false)}
                      className="rounded-lg border border-transparent px-3.5 py-2.5 text-sm font-medium hover:bg-secondary"
                    >
                      Account Security
                    </Link>
                    <Link
                      href="/sessions"
                      onClick={() => setOpen(false)}
                      className="rounded-lg border border-transparent px-3.5 py-2.5 text-sm font-medium hover:bg-secondary"
                    >
                      Active Sessions
                    </Link>
                    <Link
                      href="/login-history"
                      onClick={() => setOpen(false)}
                      className="rounded-lg border border-transparent px-3.5 py-2.5 text-sm font-medium hover:bg-secondary"
                    >
                      Login History
                    </Link>
                    <Button
                      variant="outline"
                      className="mt-2 justify-start text-destructive"
                      onClick={() => {
                        setOpen(false);
                        void handleLogout();
                      }}
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </Button>
                  </>
                ) : (
                  <div className="mt-4 flex flex-col gap-2">
                    <Button asChild onClick={() => setOpen(false)}>
                      <Link href="/register">Create Account</Link>
                    </Button>
                    <Button asChild variant="outline" onClick={() => setOpen(false)}>
                      <Link href="/login">Sign In</Link>
                    </Button>
                  </div>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </PageContainer>
    </header>
  );
}
