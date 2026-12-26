export interface SystemPermissionDefinition {
  key: string;
  name: string;
  category:
    | "dashboard"
    | "users"
    | "interviews"
    | "reports"
    | "mentorship"
    | "challenges"
    | "platform"
    | "rbac"
    | "audit";
  description: string;
}

export interface SystemRoleDefinition {
  name: string;
  displayName: string;
  description: string;
  hierarchyLevel: number;
  permissions: string[];
}

export const PERMISSIONS = {
  // Dashboards
  DASHBOARD_STUDENT: "dashboard:student",
  DASHBOARD_MENTOR: "dashboard:mentor",
  DASHBOARD_ADMIN: "dashboard:admin",

  // Users & RBAC
  USER_READ: "user:read",
  USER_UPDATE: "user:update",
  USER_DELETE: "user:delete",
  USER_MANAGE_STATUS: "user:manage_status",
  ROLE_READ: "role:read",
  ROLE_MANAGE: "role:manage",
  PERMISSION_READ: "permission:read",
  PERMISSION_MANAGE: "permission:manage",
  AUDIT_READ: "audit:read",

  // Student core preparation capabilities
  RESUME_UPLOAD: "resume:upload",
  RESUME_READ: "resume:read",
  INTERVIEW_CREATE: "interview:create",
  INTERVIEW_READ: "interview:read",
  SIMULATION_ACCESS: "simulation:access",
  READINESS_TRACK: "readiness:track",

  // Reports
  REPORT_READ: "report:read",
  REPORT_READ_ASSIGNED: "report:read_assigned",
  REPORT_READ_ALL: "report:read_all",

  // Mentorship
  MENTOR_STUDENTS_READ: "mentor:students_read",
  MENTOR_STUDENTS_READ_ALL: "mentor:students_read_all",
  MENTOR_FEEDBACK: "mentor:feedback",
  MENTOR_RECOMMEND: "mentor:recommend",
  MENTOR_ASSIGN: "mentor:assign",

  // Challenges & Leaderboards
  CHALLENGE_PARTICIPATE: "challenge:participate",
  CHALLENGE_MANAGE: "challenge:manage",
  LEADERBOARD_READ: "leaderboard:read",

  // Platform Administration
  ANALYTICS_READ: "analytics:read",
  PLATFORM_MANAGE: "platform:manage",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const SYSTEM_PERMISSIONS: SystemPermissionDefinition[] = [
  { key: PERMISSIONS.DASHBOARD_STUDENT, name: "Student Dashboard", category: "dashboard", description: "Access personal student dashboard." },
  { key: PERMISSIONS.DASHBOARD_MENTOR, name: "Mentor Dashboard", category: "dashboard", description: "Access mentor workspace dashboard." },
  { key: PERMISSIONS.DASHBOARD_ADMIN, name: "Admin Dashboard", category: "dashboard", description: "Access administrator control dashboard." },

  { key: PERMISSIONS.USER_READ, name: "Read Users", category: "users", description: "View user accounts and profiles." },
  { key: PERMISSIONS.USER_UPDATE, name: "Update Users", category: "users", description: "Modify user account metadata." },
  { key: PERMISSIONS.USER_DELETE, name: "Delete Users", category: "users", description: "Remove user accounts from the platform." },
  { key: PERMISSIONS.USER_MANAGE_STATUS, name: "Manage User Status", category: "users", description: "Activate or deactivate user accounts." },

  { key: PERMISSIONS.ROLE_READ, name: "Read Roles", category: "rbac", description: "View defined roles and user counts." },
  { key: PERMISSIONS.ROLE_MANAGE, name: "Manage Roles", category: "rbac", description: "Create roles and assign roles to users." },
  { key: PERMISSIONS.PERMISSION_READ, name: "Read Permissions", category: "rbac", description: "View permission catalog definitions." },
  { key: PERMISSIONS.PERMISSION_MANAGE, name: "Manage Permissions", category: "rbac", description: "Grant or revoke permissions for roles." },
  { key: PERMISSIONS.AUDIT_READ, name: "Read Audit Logs", category: "audit", description: "Review administrative and access audit logs." },

  { key: PERMISSIONS.RESUME_UPLOAD, name: "Upload Resumes", category: "interviews", description: "Upload personal resumes for evaluation." },
  { key: PERMISSIONS.RESUME_READ, name: "Read Resumes", category: "interviews", description: "View personal uploaded resumes." },
  { key: PERMISSIONS.INTERVIEW_CREATE, name: "Create Interviews", category: "interviews", description: "Start adaptive AI interview sessions." },
  { key: PERMISSIONS.INTERVIEW_READ, name: "Read Interviews", category: "interviews", description: "View personal interview sessions." },
  { key: PERMISSIONS.SIMULATION_ACCESS, name: "Access Simulations", category: "interviews", description: "Access company-specific recruiter simulations." },
  { key: PERMISSIONS.READINESS_TRACK, name: "Track Readiness", category: "interviews", description: "Track personal placement readiness metrics." },

  { key: PERMISSIONS.REPORT_READ, name: "Read Personal Reports", category: "reports", description: "View personal interview evaluation reports." },
  { key: PERMISSIONS.REPORT_READ_ASSIGNED, name: "Read Assigned Reports", category: "reports", description: "View reports of assigned students." },
  { key: PERMISSIONS.REPORT_READ_ALL, name: "Read All Reports", category: "reports", description: "View interview reports across all users." },

  { key: PERMISSIONS.MENTOR_STUDENTS_READ, name: "View Assigned Students", category: "mentorship", description: "View students explicitly assigned to this mentor." },
  { key: PERMISSIONS.MENTOR_STUDENTS_READ_ALL, name: "View All Students", category: "mentorship", description: "Bypass assignment restriction to view any student." },
  { key: PERMISSIONS.MENTOR_FEEDBACK, name: "Provide Feedback", category: "mentorship", description: "Leave structured feedback for assigned students." },
  { key: PERMISSIONS.MENTOR_RECOMMEND, name: "Recommend Activities", category: "mentorship", description: "Recommend preparation activities and next steps." },
  { key: PERMISSIONS.MENTOR_ASSIGN, name: "Assign Mentors", category: "mentorship", description: "Create and revoke mentor-student assignments." },

  { key: PERMISSIONS.CHALLENGE_PARTICIPATE, name: "Participate in Challenges", category: "challenges", description: "Join peer challenges and submit solutions." },
  { key: PERMISSIONS.CHALLENGE_MANAGE, name: "Manage Challenges", category: "challenges", description: "Create, update, and moderate platform challenges." },
  { key: PERMISSIONS.LEADERBOARD_READ, name: "View Leaderboards", category: "challenges", description: "View peer challenge leaderboards." },

  { key: PERMISSIONS.ANALYTICS_READ, name: "View Platform Analytics", category: "platform", description: "Access aggregate platform analytics." },
  { key: PERMISSIONS.PLATFORM_MANAGE, name: "Manage Platform", category: "platform", description: "Configure global platform settings." },
];

export const SYSTEM_ROLES: SystemRoleDefinition[] = [
  {
    name: "student",
    displayName: "Student",
    description:
      "Prepares for interviews, uploads resumes, completes simulations and challenges, and tracks placement readiness.",
    hierarchyLevel: 10,
    permissions: [
      PERMISSIONS.DASHBOARD_STUDENT,
      PERMISSIONS.RESUME_UPLOAD,
      PERMISSIONS.RESUME_READ,
      PERMISSIONS.INTERVIEW_CREATE,
      PERMISSIONS.INTERVIEW_READ,
      PERMISSIONS.SIMULATION_ACCESS,
      PERMISSIONS.REPORT_READ,
      PERMISSIONS.CHALLENGE_PARTICIPATE,
      PERMISSIONS.LEADERBOARD_READ,
      PERMISSIONS.READINESS_TRACK,
    ],
  },
  {
    name: "mentor",
    displayName: "Mentor",
    description:
      "Monitors assigned students, reviews their interview reports, provides feedback, and recommends improvement activities.",
    hierarchyLevel: 50,
    permissions: [
      PERMISSIONS.DASHBOARD_MENTOR,
      PERMISSIONS.MENTOR_STUDENTS_READ,
      PERMISSIONS.REPORT_READ_ASSIGNED,
      PERMISSIONS.MENTOR_FEEDBACK,
      PERMISSIONS.MENTOR_RECOMMEND,
      PERMISSIONS.LEADERBOARD_READ,
    ],
  },
  {
    name: "administrator",
    displayName: "Administrator",
    description:
      "Full platform oversight including user administration, role & permission management, mentor assignments, analytics, and audit logs.",
    hierarchyLevel: 100,
    permissions: SYSTEM_PERMISSIONS.map((p) => p.key),
  },
];

export const PROTECTED_ADMIN_PERMISSIONS: ReadonlySet<string> = new Set([
  PERMISSIONS.DASHBOARD_ADMIN,
  PERMISSIONS.ROLE_READ,
  PERMISSIONS.ROLE_MANAGE,
  PERMISSIONS.PERMISSION_READ,
  PERMISSIONS.PERMISSION_MANAGE,
  PERMISSIONS.USER_READ,
  PERMISSIONS.AUDIT_READ,
]);
