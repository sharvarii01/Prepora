"use client";

import * as React from "react";
import {
  Briefcase,
  Eye,
  LineChart,
  MessageSquare,
  Mic,
  Save,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PermissionGate } from "@/components/auth/permission-gate";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  AppButton,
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
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { formatTimestamp } from "@/lib/utils";
import { ApiClientError } from "@/services/api";
import {
  fetchMentorDashboard,
  fetchMentorStudentDetail,
  saveMentorStudentFeedback,
} from "@/services/rbac.service";
import type { MentorStudentDetailPayload, MentorStudentRecord } from "@/types";

function MentorDashboardContent() {
  const [scope, setScope] = React.useState<"assigned_only" | "all_students">("assigned_only");
  const [students, setStudents] = React.useState<MentorStudentRecord[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [detail, setDetail] = React.useState<MentorStudentDetailPayload | null>(null);
  const [detailOpen, setDetailOpen] = React.useState(false);
  const [feedbackDraft, setFeedbackDraft] = React.useState("");
  const [isSavingFeedback, setIsSavingFeedback] = React.useState(false);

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
      const payload = await fetchMentorStudentDetail(studentId);
      setDetail(payload);
      setFeedbackDraft(payload.assignment?.notes ?? "");
      setDetailOpen(true);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Access denied.");
    }
  };

  const handleSaveFeedback = async () => {
    if (!detail) return;
    const trimmed = feedbackDraft.trim();
    if (!trimmed) {
      toast.error("Please enter feedback before saving.");
      return;
    }

    setIsSavingFeedback(true);
    try {
      const updated = await saveMentorStudentFeedback(detail.student.id, trimmed);
      setDetail((prev) => (prev ? { ...prev, assignment: updated } : prev));
      setStudents((prev) =>
        prev.map((s) => (s.id === detail.student.id ? { ...s, notes: updated.notes } : s))
      );
      toast.success("Mentor feedback saved and shared with the student.");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save feedback.");
    } finally {
      setIsSavingFeedback(false);
    }
  };

  return (
    <PageContainer size="wide" className="space-y-8 py-10">
      <PageHeader
        eyebrow="Mentor Workspace"
        title="Mentor Dashboard"
        description="Monitor assigned students, review cross-module readiness and interview reports, and share actionable feedback. Access is strictly isolated to assigned students."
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                    <TableHead className="hidden lg:table-cell">Latest Feedback</TableHead>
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
                      <TableCell className="hidden lg:table-cell text-xs text-muted-foreground max-w-[240px] truncate">
                        {student.notes || "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void openStudentDetail(student.id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Review
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DashboardCard>

          <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{detail?.student.fullName ?? "Student Details"}</DialogTitle>
                <DialogDescription>
                  Cross-module performance verified server-side via mentor-student assignment authorization.
                </DialogDescription>
              </DialogHeader>
              {detail ? (
                <div className="space-y-5 text-sm">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <LineChart className="h-3.5 w-3.5 text-primary" />
                        Placement Readiness
                      </div>
                      {detail.performance.readiness ? (
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-lg font-bold text-foreground">
                            {detail.performance.readiness.overallScore}/100
                          </span>
                          <Badge variant="accent">
                            {detail.performance.readiness.classification}
                          </Badge>
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">No readiness calculation yet.</p>
                      )}
                    </div>

                    <div className="rounded-lg border p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Trophy className="h-3.5 w-3.5 text-warning" />
                        Peer Challenge Arena
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-lg font-bold text-foreground">
                          {detail.performance.arena.totalXp} XP
                        </span>
                        <Badge variant="outline" className="font-mono text-[11px]">
                          Lv. {detail.performance.arena.level} · {detail.performance.arena.currentStreak}d streak
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground font-mono">
                        {detail.performance.arena.challengesCompleted} completed · Avg {detail.performance.arena.averageScore}/100
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <Mic className="h-3.5 w-3.5" />
                      Recent Adaptive Interviews ({detail.performance.interviews.length})
                    </h4>
                    {detail.performance.interviews.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No completed interviews yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {detail.performance.interviews.map((rep) => (
                          <div
                            key={rep.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
                          >
                            <div className="space-y-0.5">
                              <p className="text-xs font-medium text-foreground">
                                {rep.attemptedCount}/{rep.totalQuestions} questions attempted
                              </p>
                              <p className="text-[11px] text-muted-foreground font-mono">
                                {formatTimestamp(rep.generatedAt)}
                              </p>
                            </div>
                            <Badge variant={rep.overallScore >= 70 ? "success" : "secondary"}>
                              {rep.overallScore}/100
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <Briefcase className="h-3.5 w-3.5" />
                      Recent Company Simulations ({detail.performance.simulations.length})
                    </h4>
                    {detail.performance.simulations.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No completed simulations yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {detail.performance.simulations.map((sim) => (
                          <div
                            key={sim.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
                          >
                            <div className="space-y-0.5">
                              <p className="text-xs font-medium text-foreground">
                                {sim.companyName} — {sim.targetRole}
                              </p>
                              <p className="text-[11px] text-muted-foreground font-mono">
                                {formatTimestamp(sim.generatedAt)}
                              </p>
                            </div>
                            <Badge variant={sim.overallScore >= 70 ? "success" : "secondary"}>
                              {sim.overallScore}/100
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <Separator />

                  <PermissionGate permission="mentor:feedback">
                    {detail.assignment ? (
                      <div className="space-y-2">
                        <Label htmlFor="mentor-feedback">Mentor Feedback & Guidance</Label>
                        <Textarea
                          id="mentor-feedback"
                          rows={3}
                          maxLength={300}
                          placeholder="Write actionable feedback for this student (visible on their dashboard)..."
                          value={feedbackDraft}
                          onChange={(e) => setFeedbackDraft(e.target.value)}
                        />
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {feedbackDraft.length}/300 characters
                          </span>
                          <AppButton
                            size="sm"
                            loading={isSavingFeedback}
                            loadingText="Saving..."
                            onClick={() => void handleSaveFeedback()}
                          >
                            <Save className="h-3.5 w-3.5" />
                            Save Feedback
                          </AppButton>
                        </div>
                      </div>
                    ) : (
                      <Alert>
                        <AlertDescription className="text-xs">
                          Direct feedback requires an active mentor-student assignment linked to your account.
                        </AlertDescription>
                      </Alert>
                    )}
                  </PermissionGate>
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
