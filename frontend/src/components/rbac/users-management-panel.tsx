"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, RefreshCw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PermissionGate } from "@/components/auth/permission-gate";
import { ConfirmDialog, DashboardCard, EmptyState, LoadingState } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/context/auth-context";
import { formatTimestamp } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import {
  assignUserRole,
  deleteUser,
  fetchAdminUsers,
  fetchRolesCatalog,
  updateUserStatus,
} from "@/services/rbac.service";
import type { AuthUser, PaginationMeta, RoleRecord } from "@/types";

export function UsersManagementPanel() {
  const { user: currentUser, hasPermission } = useAuth();
  const [users, setUsers] = React.useState<AuthUser[]>([]);
  const [roles, setRoles] = React.useState<RoleRecord[]>([]);
  const [meta, setMeta] = React.useState<PaginationMeta | null>(null);
  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busyUserId, setBusyUserId] = React.useState<string | null>(null);

  const loadData = React.useCallback(async (targetPage: number, q: string, rFilter: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const [userRes, rolesList] = await Promise.all([
        fetchAdminUsers({ page: targetPage, limit: 15, search: q.trim(), role: rFilter }),
        hasPermission("role:read") ? fetchRolesCatalog() : Promise.resolve([]),
      ]);
      setUsers(userRes.items);
      setMeta(userRes.meta);
      setRoles(rolesList);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load users.");
    } finally {
      setIsLoading(false);
    }
  }, [hasPermission]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      void loadData(page, search, roleFilter);
    }, 200);
    return () => clearTimeout(timer);
  }, [page, search, roleFilter, loadData]);

  const handleRoleChange = async (userId: string, roleName: string) => {
    setBusyUserId(userId);
    try {
      const res = await assignUserRole(userId, roleName);
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.data.user : u)));
      toast.success(res.message);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update role.");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleStatusToggle = async (userId: string, nextActive: boolean) => {
    setBusyUserId(userId);
    try {
      const res = await updateUserStatus(userId, nextActive);
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.data.user : u)));
      toast.success(res.message);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update status.");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDelete = async (userId: string) => {
    setBusyUserId(userId);
    try {
      const res = await deleteUser(userId);
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      toast.success(res.message);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to delete user.");
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <DashboardCard
      title="Users & Role Assignments"
      description="Assign roles, activate or deactivate accounts, and manage platform access. Role changes revoke active sessions immediately."
      headerAction={
        <Button variant="outline" size="sm" onClick={() => void loadData(page, search, roleFilter)}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      }
      contentClassName="space-y-4"
      footer={
        meta && meta.totalPages > 1 ? (
          <div className="flex w-full items-center justify-between">
            <span>
              Page {meta.page} of {meta.totalPages} ({meta.total} users)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by name or email..."
            className="pl-9"
          />
        </div>
        <Select
          value={roleFilter}
          onValueChange={(value) => {
            setPage(1);
            setRoleFilter(value);
          }}
        >
          <SelectTrigger className="sm:w-48">
            <SelectValue placeholder="Filter role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            {roles.map((r) => (
              <SelectItem key={r.name} value={r.name}>
                {r.displayName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <LoadingState variant="lines" count={5} />
      ) : error ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to load users</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : users.length === 0 ? (
        <EmptyState
          title="No matching users"
          description="Try adjusting your search query or role filter."
        />
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="hidden md:table-cell">Verified</TableHead>
                <TableHead>Active</TableHead>
                <TableHead className="hidden lg:table-cell">Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => {
                const isSelf = currentUser?.id === u.id;
                const isBusy = busyUserId === u.id;
                return (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-foreground">{u.fullName}</p>
                          {isSelf ? <Badge variant="outline">You</Badge> : null}
                        </div>
                        <p className="text-xs text-muted-foreground">{u.email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <PermissionGate
                        permission="role:manage"
                        fallback={<Badge variant="secondary" className="capitalize">{u.role}</Badge>}
                      >
                        <Select
                          value={u.role}
                          disabled={isSelf || isBusy || roles.length === 0}
                          onValueChange={(nextRole) => void handleRoleChange(u.id, nextRole)}
                        >
                          <SelectTrigger className="h-8 w-36 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {roles.map((r) => (
                              <SelectItem key={r.name} value={r.name}>
                                {r.displayName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </PermissionGate>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant={u.isEmailVerified ? "success" : "warning"}>
                        {u.isEmailVerified ? "Verified" : "Pending"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <PermissionGate
                        permission="user:manage_status"
                        fallback={
                          <Badge variant={u.isActive ? "success" : "destructive"}>
                            {u.isActive ? "Active" : "Disabled"}
                          </Badge>
                        }
                      >
                        <Switch
                          checked={u.isActive}
                          disabled={isSelf || isBusy}
                          aria-label={`Toggle active status for ${u.email}`}
                          onCheckedChange={(checked) => void handleStatusToggle(u.id, checked)}
                        />
                      </PermissionGate>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell font-mono text-xs text-muted-foreground">
                      {formatTimestamp(u.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <PermissionGate permission="user:delete">
                        <ConfirmDialog
                          trigger={
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={isSelf || isBusy}
                              className="text-destructive hover:text-destructive"
                              aria-label={`Delete ${u.email}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          }
                          title={`Delete ${u.fullName}?`}
                          description={`This permanently removes ${u.email}, their active sessions, and mentor assignments. This action is audited and cannot be undone.`}
                          confirmLabel="Delete User"
                          destructive
                          onConfirm={() => void handleDelete(u.id)}
                        />
                      </PermissionGate>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </DashboardCard>
  );
}
