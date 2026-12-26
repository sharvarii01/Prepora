"use client";

import * as React from "react";
import { Eye, MessageSquare, ShieldCheck, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { PermissionGate } from "@/components/auth/permission-gate";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  DashboardCard,
  EmptyState,
  LoadingState,
  PageContainer,
  PageHeader,
  StatCard,
} from "@/components/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { fetchMentorDashboard, fetchMentorStudentDetail } from "@/services/rbac.service";
import type { AuthUser, MentorStudentRecord } from "@/types";

function MentorDashboardContent() {
  const [scope, setScope] = React.useState<"assigned_only" | "all_students">("assigned_only");
  const [students, setStudents] = React.useState<MentorStudentRecord[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedStudent, setSelectedStudent] = React.useState<AuthUser | null>(null);
  const [detailOpen, setDetailOpen] = React.useState(false);

  React.useEffect(() => {
    fetchMentorDashboard()
      .then((res) => {
        setScope(res.scope);
        setStudents(res.assignedStudents);
      })
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : "Failed to load mentor dashboard.")
      )
      .finally(() => setIsLoading(false));
  }, []);

  const openStudentDetail = async (studentId: string) => {
    try {
      const detail = await fetchMentorStudentDetail(studentId);
      setSelectedStudent(detail);
      setDetailOpen(true);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Access denied.");
    }
  };

  return (
    <PageContainer size="wide" className="space-y-8 py-10">
      <PageHeader
        eyebrow="Mentor Workspace"
        title="Mentor Dashboard"
        description="Monitor assigned students, review readiness progress, and provide guidance. Access is strictly isolated to assigned students."
        badge={
          <Badge variant="accent">
            {scope === "all_students" ? "Broad Read Scope" : "Assigned Students Only"}
          </Badge>
        }
      />

      {isLoading ? (
        <div className="space-y-4">
          <LoadingState variant="cards" count={3} />
          <LoadingState variant="panel" />
        </div>
      ) : error ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to load Mentor Dashboard</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Accessible Students"
              value={students.length}
              tone="primary"
              icon={<Users className="h-4 w-4" />}
              description="Filtered strictly on the backend."
            />
            <PermissionGate permission="mentor:feedback">
              <StatCard
                label="Feedback Access"
                value="Enabled"
                tone="success"
                icon={<MessageSquare className="h-4 w-4" />}
                description="Permission: mentor:feedback"
              />
            </PermissionGate>
            <PermissionGate permission="mentor:recommend">
              <StatCard
                label="Recommendations"
                value="Enabled"
                tone="success"
                icon={<Sparkles className="h-4 w-4" />}
                description="Permission: mentor:recommend"
              />
            </PermissionGate>
          </div>

          <DashboardCard
            title="Assigned Students"
            description="Only students explicitly assigned to your mentor account appear below."
            contentClassName="p-0"
          >
            {students.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Users className="h-5 w-5" />}
                  title="No students assigned yet"
                  description="An Administrator can assign students to you from the Admin RBAC console."
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead className="hidden md:table-cell">Email Status</TableHead>
                    <TableHead className="hidden sm:table-cell">Assigned</TableHead>
                    <TableHead className="hidden lg:table-cell">Notes</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell>
                        <p className="text-sm font-medium text-foreground">{student.fullName}</p>
                        <p className="text-xs text-muted-foreground">{student.email}</p>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Badge variant={student.isEmailVerified ? "success" : "warning"}>
                          {student.isEmailVerified ? "Verified" : "Pending"}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell font-mono text-xs text-muted-foreground">
                        {student.assignedAt ? formatTimestamp(student.assignedAt) : "All-access"}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">
                        {student.notes || "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void openStudentDetail(student.id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DashboardCard>

          <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{selectedStudent?.fullName ?? "Student Details"}</DialogTitle>
                <DialogDescription>
                  Verified server-side via mentor-student assignment authorization.
                </DialogDescription>
              </DialogHeader>
              {selectedStudent ? (
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="text-muted-foreground">Email</span>
                    <span className="font-medium text-foreground">{selectedStudent.email}</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="text-muted-foreground">Role</span>
                    <Badge variant="outline" className="capitalize">
                      {selectedStudent.role}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="text-muted-foreground">Email Verified</span>
                    <Badge variant={selectedStudent.isEmailVerified ? "success" : "warning"}>
                      {selectedStudent.isEmailVerified ? "Verified" : "Pending"}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Last Sign-In</span>
                    <span className="font-mono text-xs text-foreground">
                      {selectedStudent.lastLoginAt
                        ? formatTimestamp(selectedStudent.lastLoginAt)
                        : "Never"}
                    </span>
                  </div>
                  <Alert>
                    <ShieldCheck className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      Interview reports and feedback submission will populate here when the AI
                      Interview Engine module is implemented.
                    </AlertDescription>
                  </Alert>
                </div>
              ) : null}
            </DialogContent>
          </Dialog>
        </>
      )}
    </PageContainer>
  );
}

export default function MentorDashboardPage() {
  return (
    <ProtectedRoute requiredPermissions={["dashboard:mentor"]}>
      <MentorDashboardContent />
    </ProtectedRoute>
  );
}
