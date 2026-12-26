import { apiRequest } from "@/services/api";
import type {
  AdminDashboardMetrics,
  AuditLogRecord,
  AuthUser,
  MentorAssignmentRecord,
  MentorStudentDetailPayload,
  MentorStudentRecord,
  MentorSummary,
  MentorWithCount,
  PaginationMeta,
  PermissionRecord,
  RoleRecord,
} from "@/types";

export async function fetchPermissionsCatalog() {
  const { payload } = await apiRequest<{ permissions: PermissionRecord[] }>("/rbac/permissions", {
    cache: "no-store",
  });
  return payload.data.permissions;
}

export async function fetchRolesCatalog() {
  const { payload } = await apiRequest<{ roles: RoleRecord[] }>("/rbac/roles", {
    cache: "no-store",
  });
  return payload.data.roles;
}

export async function createRole(input: {
  name: string;
  displayName: string;
  description: string;
  hierarchyLevel: number;
  permissionKeys: string[];
}) {
  const { payload } = await apiRequest<{ role: RoleRecord }>("/rbac/roles", {
    method: "POST",
    body: input,
  });
  return payload;
}

export async function updateRolePermissions(roleId: string, permissionKeys: string[]) {
  const { payload } = await apiRequest<{
    roleId: string;
    roleName: string;
    permissions: string[];
  }>(`/rbac/roles/${encodeURIComponent(roleId)}/permissions`, {
    method: "PATCH",
    body: { permissionKeys },
  });
  return payload;
}

export async function fetchAdminUsers(params?: {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
}) {
  const qs = new URLSearchParams();
  qs.set("page", String(params?.page ?? 1));
  qs.set("limit", String(params?.limit ?? 20));
  if (params?.search) qs.set("search", params.search);
  if (params?.role && params.role !== "all") qs.set("role", params.role);

  const { payload } = await apiRequest<{ users: AuthUser[] }>(`/rbac/users?${qs.toString()}`, {
    cache: "no-store",
  });
  return {
    items: payload.data.users,
    meta: payload.meta as unknown as PaginationMeta,
  };
}

export async function assignUserRole(userId: string, roleName: string) {
  const { payload } = await apiRequest<{
    user: AuthUser;
    previousRole: string;
    newRole: string;
  }>(`/rbac/users/${encodeURIComponent(userId)}/role`, {
    method: "PATCH",
    body: { roleName },
  });
  return payload;
}

export async function updateUserStatus(userId: string, isActive: boolean) {
  const { payload } = await apiRequest<{ user: AuthUser }>(
    `/rbac/users/${encodeURIComponent(userId)}/status`,
    {
      method: "PATCH",
      body: { isActive },
    }
  );
  return payload;
}

export async function deleteUser(userId: string) {
  const { payload } = await apiRequest<{ deleted: { id: string; email: string } }>(
    `/rbac/users/${encodeURIComponent(userId)}`,
    { method: "DELETE" }
  );
  return payload;
}

export async function fetchMentors() {
  const { payload } = await apiRequest<{ mentors: MentorWithCount[] }>("/rbac/mentors", {
    cache: "no-store",
  });
  return payload.data.mentors;
}

export async function fetchMentorAssignments() {
  const { payload } = await apiRequest<{ assignments: MentorAssignmentRecord[] }>(
    "/rbac/mentor-assignments",
    { cache: "no-store" }
  );
  return payload.data.assignments;
}

export async function createMentorAssignment(input: {
  mentorId: string;
  studentId: string;
  notes?: string;
}) {
  const { payload } = await apiRequest<{ assignment: MentorAssignmentRecord }>(
    "/rbac/mentor-assignments",
    {
      method: "POST",
      body: input,
    }
  );
  return payload;
}

export async function removeMentorAssignment(assignmentId: string) {
  const { payload } = await apiRequest<{ removed: { id: string } }>(
    `/rbac/mentor-assignments/${encodeURIComponent(assignmentId)}`,
    { method: "DELETE" }
  );
  return payload;
}

export async function fetchAuditLogs(params?: {
  page?: number;
  limit?: number;
  outcome?: string;
}) {
  const qs = new URLSearchParams();
  qs.set("page", String(params?.page ?? 1));
  qs.set("limit", String(params?.limit ?? 20));
  if (params?.outcome && params.outcome !== "all") qs.set("outcome", params.outcome);

  const { payload } = await apiRequest<{ logs: AuditLogRecord[] }>(
    `/rbac/audit-logs?${qs.toString()}`,
    { cache: "no-store" }
  );
  return {
    items: payload.data.logs,
    meta: payload.meta as unknown as PaginationMeta,
  };
}

// Role-scoped dashboards
export async function fetchStudentDashboard() {
  const { payload } = await apiRequest<{
    user: AuthUser;
    permissions: string[];
    activeSessionCount: number;
    assignedMentors: MentorSummary[];
  }>("/dashboards/student", { cache: "no-store" });
  return payload.data;
}

export async function fetchMentorDashboard() {
  const { payload } = await apiRequest<{
    scope: "assigned_only" | "all_students";
    assignedStudents: MentorStudentRecord[];
    permissions: string[];
  }>("/dashboards/mentor", { cache: "no-store" });
  return payload.data;
}

export async function fetchMentorStudentDetail(studentId: string) {
  const { payload } = await apiRequest<MentorStudentDetailPayload>(
    `/dashboards/mentor/students/${encodeURIComponent(studentId)}`,
    { cache: "no-store" }
  );
  return payload.data;
}

export async function saveMentorStudentFeedback(studentId: string, notes: string) {
  const { payload } = await apiRequest<{
    assignment: { id: string; notes: string; assignedAt: string };
  }>(`/dashboards/mentor/students/${encodeURIComponent(studentId)}/feedback`, {
    method: "PATCH",
    body: { notes },
  });
  return payload.data.assignment;
}

export async function fetchAdminDashboardMetrics() {
  const { payload } = await apiRequest<{ metrics: AdminDashboardMetrics }>("/dashboards/admin", {
    cache: "no-store",
  });
  return payload.data.metrics;
}
