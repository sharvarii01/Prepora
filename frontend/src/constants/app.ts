import type { PlannedModule } from "@/types";

export const BRAND = {
  name: "PREPORA",
  tagline: "Prepare. Perform. Progress.",
  description:
    "An intelligent career preparation platform designed to help candidates prepare for technical interviews, evaluate their skills, simulate recruitment experiences, and improve placement readiness.",
  version: "0.1.0-foundation",
} as const;

export const PLANNED_MODULES: PlannedModule[] = [
  {
    id: "adaptive-interview-engine",
    name: "Adaptive AI Interview Engine",
    description:
      "Dynamic technical and behavioral interview flows powered by structured server-side Gemini orchestration.",
    phase: "Phase 2",
    status: "Completed",
    category: "AI Engine",
  },
  {
    id: "placement-readiness-engine",
    name: "AI Placement Readiness Engine",
    description:
      "Skill evaluation frameworks, resume diagnostics, weighted scoring, and personalized preparation roadmaps.",
    phase: "Phase 3",
    status: "Completed",
    category: "Assessment",
  },
  {
    id: "ai-recruiter-simulator",
    name: "AI Recruiter Simulator",
    description:
      "Company-specific recruitment process simulations modeled around configurable interview profiles and multi-round stages.",
    phase: "Phase 4",
    status: "Completed",
    category: "AI Engine",
  },
  {
    id: "peer-challenge-arena",
    name: "Peer Challenge Arena",
    description:
      "Collaborative problem-solving challenges, structured submissions, and competitive leaderboards.",
    phase: "Phase 5",
    status: "Completed",
    category: "Practice",
  },
  {
    id: "enterprise-authentication",
    name: "Enterprise Authentication",
    description:
      "Custom JWT session lifecycle with secure HTTP-only cookies, password hashing, email verification, lockout, and activity tracking.",
    phase: "Phase 1",
    status: "Completed",
    category: "Security",
  },
  {
    id: "role-based-access-control",
    name: "Role-Based Access Control",
    description:
      "Granular permissions, extensible roles, mentor-student scoping, and audit logging across Student, Mentor, and Administrator roles.",
    phase: "Phase 1",
    status: "Completed",
    category: "Security",
  },
];

export const NAV_ITEMS = [
  {
    label: "Foundation Overview",
    href: "/",
    description: "Architecture & live API status",
  },
  {
    label: "Design System",
    href: "/design-system",
    description: "shadcn/ui & shared primitives",
  },
] as const;

export const PLANNED_ROLES = [
  {
    role: "Student",
    summary: "Prepares for technical interviews, completes assessments, and tracks readiness.",
  },
  {
    role: "Mentor",
    summary: "Reviews candidate performance, provides guidance, and monitors preparation progress.",
  },
  {
    role: "Administrator",
    summary: "Manages platform configuration, role permissions, content, and audit oversight.",
  },
] as const;
