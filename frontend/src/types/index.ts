export interface ApiResponse<T> {
  success: true;
  message: string;
  data: T;
  meta?: Record<string, unknown>;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  requestId?: string;
  timestamp: string;
}

export type DatabaseConnectionState =
  | "connected"
  | "connecting"
  | "disconnected"
  | "disconnecting"
  | "unconfigured";

export interface HealthReport {
  service: string;
  tagline: string;
  status: "healthy" | "degraded";
  environment: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
  database: {
    state: DatabaseConnectionState;
    configured: boolean;
    host: string | null;
    database: string | null;
  };
  services: {
    ai: {
      provider: "groq" | "google-gemini";
      configured: boolean;
      model: string;
    };
    email: {
      configured: boolean;
    };
  };
}

export interface PlannedModule {
  id: string;
  name: string;
  description: string;
  phase: string;
  status: "Planned" | "Completed";
  category: "AI Engine" | "Assessment" | "Practice" | "Security";
}

export type UserRole = "student" | "mentor" | "administrator" | (string & {});

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isEmailVerified: boolean;
  emailVerifiedAt: string | null;
  passwordChangedAt: string;
  passwordExpiresAt: string | null;
  isPasswordExpired: boolean;
  lastLoginAt: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface ActiveSession {
  sessionId: string;
  deviceName: string;
  deviceType: string;
  browser: string;
  os: string;
  ipAddress: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export type LoginActivityStatus = "success" | "failed" | "locked" | "unverified";

export interface LoginActivityItem {
  id: string;
  emailAttempted: string;
  status: LoginActivityStatus;
  failureReason: string | null;
  ipAddress: string;
  deviceName: string;
  browser: string;
  os: string;
  createdAt: string;
}

export type SecurityAlertSeverity = "info" | "warning" | "critical";

export interface SecurityAlertItem {
  id: string;
  type: string;
  severity: SecurityAlertSeverity;
  title: string;
  message: string;
  metadata: Record<string, unknown> | null;
  isRead: boolean;
  readAt: string | null;
  emailSent: boolean;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  unreadCount?: number;
}

export interface PermissionRecord {
  id: string;
  key: string;
  name: string;
  category: string;
  description: string;
  isSystem: boolean;
}

export interface RoleRecord {
  id: string;
  name: string;
  displayName: string;
  description: string;
  isSystem: boolean;
  hierarchyLevel: number;
  isActive: boolean;
  userCount: number;
  permissions: string[];
}

export interface MentorSummary {
  id: string;
  fullName: string;
  email: string;
  assignedAt: string;
  notes: string;
}

export interface MentorWithCount extends AuthUser {
  assignedStudentCount: number;
}

export interface MentorAssignmentRecord {
  id: string;
  mentor: { id: string; fullName: string; email: string };
  student: { id: string; fullName: string; email: string };
  assignedBy: { id: string; fullName: string } | null;
  notes: string;
  status: "active" | "inactive";
  assignedAt: string;
}

export interface MentorStudentRecord extends AuthUser {
  assignedAt: string | null;
  notes: string;
  scope: "assigned" | "all";
}

export interface MentorStudentDetailPayload {
  student: AuthUser;
  performance: {
    readiness: {
      overallScore: number;
      classification: string;
      isHighPotential: boolean;
      calculatedAt: string;
    } | null;
    interviews: Array<{
      id: string;
      overallScore: number;
      attemptedCount: number;
      totalQuestions: number;
      strongAreas: string[];
      weakAreas: string[];
      generatedAt: string;
    }>;
    simulations: Array<{
      id: string;
      companyName: string;
      targetRole: string;
      overallScore: number;
      attemptedCount: number;
      totalQuestions: number;
      generatedAt: string;
    }>;
    arena: {
      totalXp: number;
      level: number;
      challengesCompleted: number;
      averageScore: number;
      currentStreak: number;
    };
  };
  assignment: {
    id: string;
    notes: string;
    assignedAt: string;
  } | null;
}

export interface AuditLogRecord {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  outcome: "success" | "denied" | "failure";
  details: Record<string, unknown> | null;
  ipAddress: string;
  createdAt: string;
}

export interface AdminDashboardMetrics {
  totalUsers: number;
  activeUsers: number;
  studentsCount: number;
  mentorsCount: number;
  adminsCount: number;
  activeSessionsCount: number;
  activeAssignmentsCount: number;
  rolesCount: number;
  permissionsCount: number;
  auditLogsCount: number;
  deniedAccessCount: number;
}
