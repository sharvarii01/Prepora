"use client";

import * as React from "react";
import { Plus, RefreshCw, Save, Shield } from "lucide-react";
import { toast } from "sonner";
import { PermissionGate } from "@/components/auth/permission-gate";
import { AppButton, DashboardCard, LoadingState } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/auth-context";
import { ApiClientError } from "@/services/api";
import {
  createRole,
  fetchPermissionsCatalog,
  fetchRolesCatalog,
  updateRolePermissions,
} from "@/services/rbac.service";
import type { PermissionRecord, RoleRecord } from "@/types";

export function RolesPermissionsPanel() {
  const { refreshUser } = useAuth();
  const [roles, setRoles] = React.useState<RoleRecord[]>([]);
  const [permissions, setPermissions] = React.useState<PermissionRecord[]>([]);
  const [selectedRoleId, setSelectedRoleId] = React.useState<string>("");
  const [draftKeys, setDraftKeys] = React.useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Create Role Dialog state
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newDisplay, setNewDisplay] = React.useState("");
  const [newDesc, setNewDesc] = React.useState("");
  const [newLevel, setNewLevel] = React.useState("30");
  const [isCreating, setIsCreating] = React.useState(false);

  const loadCatalog = React.useCallback(async (keepSelectedId?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const [rolesList, permsList] = await Promise.all([
        fetchRolesCatalog(),
        fetchPermissionsCatalog(),
      ]);
      setRoles(rolesList);
      setPermissions(permsList);

      const target =
        rolesList.find((r) => r.id === keepSelectedId) ?? rolesList[0];
      if (target) {
        setSelectedRoleId(target.id);
        setDraftKeys(new Set(target.permissions));
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load RBAC catalog.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? null;

  const groupedPermissions = React.useMemo(() => {
    const map = new Map<string, PermissionRecord[]>();
    for (const perm of permissions) {
      const list = map.get(perm.category) ?? [];
      list.push(perm);
      map.set(perm.category, list);
    }
    return Array.from(map.entries());
  }, [permissions]);

  const selectRole = (role: RoleRecord) => {
    setSelectedRoleId(role.id);
    setDraftKeys(new Set(role.permissions));
  };

  const togglePermission = (key: string) => {
    setDraftKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSavePermissions = async () => {
    if (!selectedRole) return;
    setIsSaving(true);
    try {
      const res = await updateRolePermissions(selectedRole.id, Array.from(draftKeys));
      toast.success(res.message);
      await loadCatalog(selectedRole.id);
      await refreshUser();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save permissions.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    try {
      const res = await createRole({
        name: newName.trim().toLowerCase(),
        displayName: newDisplay.trim(),
        description: newDesc.trim(),
        hierarchyLevel: Number(newLevel),
        permissionKeys: [],
      });
      toast.success(res.message);
      setDialogOpen(false);
      setNewName("");
      setNewDisplay("");
      setNewDesc("");
      setNewLevel("30");
      await loadCatalog(res.data.role.id);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to create role.");
    } finally {
      setIsCreating(false);
    }
  };

  if (isLoading) return <LoadingState variant="panel" />;

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Unable to load roles & permissions</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Roles list */}
      <div className="lg:col-span-4 space-y-4">
        <DashboardCard
          title="Roles"
          description="System and custom roles."
          headerAction={
            <PermissionGate permission="role:manage">
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-3.5 w-3.5" />
                    New Role
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <form onSubmit={(e) => void handleCreateRole(e)} className="space-y-4">
                    <DialogHeader>
                      <DialogTitle>Create Custom Role</DialogTitle>
                      <DialogDescription>
                        Extend PREPORA with an additional role. Assign permissions after creation.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                      <Label htmlFor="role-slug">Slug identifier</Label>
                      <Input
                        id="role-slug"
                        placeholder="placement_officer"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="role-display">Display name</Label>
                      <Input
                        id="role-display"
                        placeholder="Placement Officer"
                        value={newDisplay}
                        onChange={(e) => setNewDisplay(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="role-level">Hierarchy level (1–99)</Label>
                      <Input
                        id="role-level"
                        type="number"
                        min={1}
                        max={99}
                        value={newLevel}
                        onChange={(e) => setNewLevel(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="role-desc">Description</Label>
                      <Textarea
                        id="role-desc"
                        placeholder="Responsibilities for this role..."
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                      />
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                        Cancel
                      </Button>
                      <AppButton type="submit" loading={isCreating} loadingText="Creating...">
                        Create Role
                      </AppButton>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </PermissionGate>
          }
        >
          <div className="space-y-2">
            {roles.map((role) => {
              const active = role.id === selectedRoleId;
              return (
                <Button
                  key={role.id}
                  type="button"
                  variant="outline"
                  onClick={() => selectRole(role)}
                  aria-pressed={active}
                  className={`h-auto w-full flex-col items-stretch justify-start whitespace-normal rounded-xl p-3.5 text-left font-normal ${
                    active
                      ? "border-primary/40 bg-primary/5 hover:bg-primary/10"
                      : "border-border bg-background hover:bg-muted/50"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-medium text-sm text-foreground">
                      <Shield className="h-3.5 w-3.5 text-primary" />
                      {role.displayName}
                    </span>
                    <Badge variant={role.isSystem ? "secondary" : "accent"}>
                      {role.isSystem ? "System" : "Custom"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                    {role.description || role.name}
                  </p>
                  <div className="mt-2 flex items-center gap-3 font-mono text-[11px] text-muted-foreground">
                    <span>Level {role.hierarchyLevel}</span>
                    <span>{role.permissions.length} perms</span>
                    <span>{role.userCount} users</span>
                  </div>
                </Button>
              );
            })}
          </div>
        </DashboardCard>
      </div>

      {/* Permissions matrix */}
      <div className="lg:col-span-8">
        <DashboardCard
          title={selectedRole ? `${selectedRole.displayName} Permissions` : "Select a role"}
          description={
            selectedRole?.name === "administrator"
              ? "Core administrator permissions are protected server-side to prevent self-lockout."
              : "Toggle permissions granted to this role. Changes take effect immediately across API routes."
          }
          headerAction={
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => void loadCatalog(selectedRoleId)}>
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </Button>
              <PermissionGate permission="permission:manage">
                <AppButton
                  size="sm"
                  disabled={!selectedRole}
                  loading={isSaving}
                  loadingText="Saving..."
                  leftIcon={<Save className="h-3.5 w-3.5" />}
                  onClick={() => void handleSavePermissions()}
                >
                  Save Changes
                </AppButton>
              </PermissionGate>
            </div>
          }
        >
          <div className="space-y-6">
            {groupedPermissions.map(([category, perms]) => (
              <div key={category} className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {category}
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {perms.map((perm) => {
                    const checked = draftKeys.has(perm.key);
                    return (
                      <Label
                        key={perm.id}
                        className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-background p-3 font-normal leading-normal transition-colors hover:bg-muted/40"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => togglePermission(perm.key)}
                          className="mt-0.5"
                        />
                        <div className="space-y-0.5">
                          <p className="text-sm font-medium text-foreground leading-none">
                            {perm.name}
                          </p>
                          <p className="font-mono text-[11px] text-primary">{perm.key}</p>
                          <p className="text-xs text-muted-foreground">{perm.description}</p>
                        </div>
                      </Label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </DashboardCard>
      </div>
    </div>
  );
}
