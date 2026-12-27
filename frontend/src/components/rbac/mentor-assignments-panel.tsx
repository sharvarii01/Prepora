"use client";

import * as React from "react";
import { Link2, RefreshCw, Unlink } from "lucide-react";
import { toast } from "sonner";
import { AppButton, ConfirmDialog, DashboardCard, EmptyState, LoadingState } from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatTimestamp } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import {
  createMentorAssignment,
  fetchAdminUsers,
  fetchMentorAssignments,
  fetchMentors,
  fetchRolesCatalog,
  removeMentorAssignment,
} from "@/services/rbac.service";
import type { AuthUser, MentorAssignmentRecord, MentorWithCount } from "@/types";

export function MentorAssignmentsPanel() {
  const [mentors, setMentors] = React.useState<MentorWithCount[]>([]);
  const [students, setStudents] = React.useState<AuthUser[]>([]);
  const [assignments, setAssignments] = React.useState<MentorAssignmentRecord[]>([]);
  const [selectedMentor, setSelectedMentor] = React.useState("");
  const [selectedStudent, setSelectedStudent] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [mentorList, usersRes, rolesList, assignmentList] = await Promise.all([
        fetchMentors(),
        fetchAdminUsers({ limit: 100 }),
        fetchRolesCatalog(),
        fetchMentorAssignments(),
      ]);
      const studentRoleNames = new Set(
        rolesList.filter((r) => r.isActive && r.permissions.includes("dashboard:student")).map((r) => r.name)
      );
      setMentors(mentorList);
      setStudents(
        usersRes.items.filter((s) => s.isActive && studentRoleNames.has(s.role.toLowerCase()))
      );
      setAssignments(assignmentList);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load mentor assignments.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMentor || !selectedStudent) {
      toast.error("Please select both a mentor and a student.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createMentorAssignment({
        mentorId: selectedMentor,
        studentId: selectedStudent,
        notes: notes.trim(),
      });
      toast.success(res.message);
      setNotes("");
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to assign mentor.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnassign = async (assignmentId: string) => {
    try {
      const res = await removeMentorAssignment(assignmentId);
      setAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
      toast.success(res.message);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to remove assignment.");
    }
  };

  if (isLoading) return <LoadingState variant="panel" />;

  return (
    <div className="space-y-6">
      <DashboardCard
        title="Assign Mentor to Student"
        description="Mentors can only view records for students actively assigned to them unless granted broader override permissions."
      >
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : mentors.length === 0 ? (
          <Alert variant="warning">
            <AlertTitle>No Mentor accounts available</AlertTitle>
            <AlertDescription>
              Promote an account to the <strong>Mentor</strong> role in the Users &amp; Roles tab
              before creating mentor-student assignments.
            </AlertDescription>
          </Alert>
        ) : (
          <form onSubmit={(e) => void handleAssign(e)} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
            <div className="space-y-2">
              <Label>Mentor</Label>
              <Select value={selectedMentor} onValueChange={setSelectedMentor}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose mentor" />
                </SelectTrigger>
                <SelectContent>
                  {mentors.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.fullName} ({m.assignedStudentCount})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Student</Label>
              <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose student" />
                </SelectTrigger>
                <SelectContent>
                  {students.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.fullName} ({s.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="assignment-notes">Notes (optional)</Label>
              <Input
                id="assignment-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Placement Cohort A"
              />
            </div>

            <AppButton
              type="submit"
              loading={isSubmitting}
              loadingText="Assigning..."
              leftIcon={<Link2 className="h-4 w-4" />}
            >
              Assign
            </AppButton>
          </form>
        )}
      </DashboardCard>

      <DashboardCard
        title="Active Assignments"
        description="Current mentor-student relationships enforced across backend APIs."
        headerAction={
          <Button variant="outline" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
        contentClassName="p-0"
      >
        {assignments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No active mentor assignments"
              description="Assign a student to a mentor above to grant scoped access to their progress."
            />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mentor</TableHead>
                <TableHead>Student</TableHead>
                <TableHead className="hidden md:table-cell">Notes</TableHead>
                <TableHead className="hidden sm:table-cell">Assigned</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignments.map((a) => (
                <TableRow key={a.id}>
                  <TableCell>
                    <p className="text-sm font-medium text-foreground">{a.mentor.fullName}</p>
                    <p className="text-xs text-muted-foreground">{a.mentor.email}</p>
                  </TableCell>
                  <TableCell>
                    <p className="text-sm font-medium text-foreground">{a.student.fullName}</p>
                    <p className="text-xs text-muted-foreground">{a.student.email}</p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                    {a.notes || "—"}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell font-mono text-xs text-muted-foreground">
                    {formatTimestamp(a.assignedAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <ConfirmDialog
                      trigger={
                        <Button variant="outline" size="sm">
                          <Unlink className="h-3.5 w-3.5" />
                          Unassign
                        </Button>
                      }
                      title="Remove mentor assignment?"
                      description={`${a.mentor.fullName} will immediately lose access to ${a.student.fullName}'s records.`}
                      confirmLabel="Remove"
                      destructive
                      onConfirm={() => void handleUnassign(a.id)}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DashboardCard>
    </div>
  );
}
