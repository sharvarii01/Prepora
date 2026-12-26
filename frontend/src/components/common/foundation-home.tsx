"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Layers, Lock, ShieldCheck, Sparkles, Terminal } from "lucide-react";
import { SystemHealthPanel } from "@/components/common/system-health-panel";
import {
  DashboardCard,
  PageContainer,
  SectionHeader,
} from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BRAND, PLANNED_MODULES, PLANNED_ROLES } from "@/constants/app";

const fadeUp = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const },
};

const FOUNDATION_LAYERS = [
  {
    icon: Terminal,
    title: "Express + TypeScript REST API",
    detail: "Versioned /api/v1 routing, Helmet headers, CORS allowlist, Zod validation, and centralized error handling.",
  },
  {
    icon: Layers,
    title: "MongoDB + Mongoose ODM",
    detail: "Centralized connection lifecycle, retry timeout config, graceful shutdown, and planned collection registry.",
  },
  {
    icon: Sparkles,
    title: "Server-Side Gemini AI Layer",
    detail: "Isolated provider config, prompt template registry, timeout abort controller, and sliding-window rate guard.",
  },
  {
    icon: ShieldCheck,
    title: "shadcn/ui Design System",
    detail: "Global light/dark CSS tokens, accessible Radix primitives, Framer Motion, Lucide icons, and Recharts wrapper.",
  },
];

export function FoundationHome() {
  return (
    <div className="relative">
      {/* Subtle architectural hero backdrop */}
      <section className="relative border-b border-border/80 bg-grid-subtle">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/40 via-background/80 to-background"
        />
        <PageContainer size="wide" className="relative py-16 sm:py-20">
          <motion.div {...fadeUp} className="max-w-3xl space-y-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="accent" className="font-medium">
                Foundation Ready
              </Badge>
              <Badge variant="outline" className="font-mono text-[11px]">
                Phase 0 · Architecture & Infrastructure
              </Badge>
            </div>

            <div className="space-y-3">
              <h1 className="font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
                {BRAND.name} <span className="brand-gradient-text">{BRAND.tagline}</span>
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {BRAND.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button asChild size="lg">
                <a href="#system-status">
                  Inspect Live Status
                  <ArrowRight className="h-4 w-4" />
                </a>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/design-system">Explore Design System</Link>
              </Button>
            </div>
          </motion.div>
        </PageContainer>
      </section>

      <PageContainer size="wide" className="space-y-16 py-12 sm:py-16">
        {/* Live backend connectivity */}
        <section id="system-status" className="space-y-6 scroll-mt-24">
          <SectionHeader
            title="Live System Connectivity"
            description="Real-time status reported directly by the Express backend at GET /api/v1/health."
          />
          <SystemHealthPanel />
        </section>

        <Separator />

        {/* Architectural layers */}
        <section className="space-y-6">
          <SectionHeader
            title="Initialized Technical Layers"
            description="Core infrastructure established in this foundation before implementing application modules."
          />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {FOUNDATION_LAYERS.map((layer) => {
              const Icon = layer.icon;
              return (
                <DashboardCard key={layer.title} className="h-full">
                  <div className="space-y-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="font-display text-sm font-semibold text-foreground">
                      {layer.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">{layer.detail}</p>
                  </div>
                </DashboardCard>
              );
            })}
          </div>
        </section>

        <Separator />

        {/* Upcoming modules — honestly labeled Planned */}
        <section className="space-y-6">
          <SectionHeader
            title="Platform Module Roadmap"
            description="The six major PREPORA modules are intentionally deferred from initialization and will share this unified architecture."
            action={
              <Badge variant="secondary">
                <Lock className="h-3 w-3" />
                Not Yet Implemented
              </Badge>
            }
          />
          <DashboardCard contentClassName="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Module</TableHead>
                  <TableHead className="hidden md:table-cell">Category</TableHead>
                  <TableHead className="hidden sm:table-cell">Target</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {PLANNED_MODULES.map((mod) => (
                  <TableRow key={mod.id}>
                    <TableCell>
                      <div className="space-y-0.5">
                        <p className="font-medium text-foreground">{mod.name}</p>
                        <p className="text-xs text-muted-foreground max-w-xl">{mod.description}</p>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant="outline">{mod.category}</Badge>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell font-mono text-xs text-muted-foreground">
                      {mod.phase}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={mod.status === "Completed" ? "success" : "secondary"}>
                        {mod.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DashboardCard>
        </section>

        {/* Planned Roles */}
        <section className="space-y-6">
          <SectionHeader
            title="Planned User Roles"
            description="Access tiers that will be enforced once Enterprise Authentication and RBAC are implemented."
          />
          <div className="grid gap-4 md:grid-cols-3">
            {PLANNED_ROLES.map((item) => (
              <DashboardCard key={item.role} title={item.role}>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.summary}</p>
              </DashboardCard>
            ))}
          </div>
        </section>
      </PageContainer>
    </div>
  );
}
