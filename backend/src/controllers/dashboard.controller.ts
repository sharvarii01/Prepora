import type { Request, Response } from "express";
import {
  AuditLog,
  CompanyInterviewReport,
  InterviewReport,
  LeaderboardEntry,
  MentorAssignment,
  Permission,
  PlacementReadiness,
  Role,
  Session,
  User,
  UserStreak,
  toSafeUser,
  type IUser,
} from "../models";
import { recordAuditLog } from "../services/audit.service";
import { getRoleNamesWithPermission, resolveRolePermissions } from "../services/rbac.service";
import { ApiError } from "../utils/ApiError";
import { sendResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const getStudentDashboard = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();

  const assignments = await MentorAssignment.find({
    studentId: req.auth.user._id,
    status: "active",
  })
    .populate<{ mentorId: IUser | null }>("mentorId", "fullName email")
    .lean();

  const mentors = assignments
    .filter((a) => a.mentorId)
    .map((a) => ({
      id: String(a.mentorId!._id),
      fullName: a.mentorId!.fullName,
      email: a.mentorId!.email,
      assignedAt: a.assignedAt.toISOString(),
      notes: a.notes,
    }));

  const activeSessionCount = await Session.countDocuments({
    userId: req.auth.user._id,
    isRevoked: false,
    expiresAt: { $gt: new Date() },
  });

  sendResponse(res, 200, "Student dashboard loaded.", {
    user: toSafeUser(req.auth.user),
    permissions: req.auth.permissions,
    activeSessionCount,
    assignedMentors: mentors,
  });
});

export const getMentorDashboard = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();

  const canReadAll = req.auth.permissions.includes("mentor:students_read_all");
  const studentRoleNames = canReadAll ? await getRoleNamesWithPermission("dashboard:student") : [];

  const students = canReadAll
    ? (await User.find({ role: { $in: studentRoleNames }, isActive: true }).sort({ fullName: 1 })).map((u) => ({
        ...toSafeUser(u),
        assignedAt: null as string | null,
        notes: "",
        scope: "all" as const,
      }))
    : (
        await MentorAssignment.find({ mentorId: req.auth.user._id, status: "active" })
          .populate<{ studentId: IUser | null }>(
            "studentId",
            "fullName email role isEmailVerified emailVerifiedAt passwordChangedAt passwordExpiresAt lastLoginAt isActive createdAt"
          )
          .sort({ assignedAt: -1 })
      )
        .filter((a) => a.studentId && a.studentId.isActive)
        .map((a) => ({
          ...toSafeUser(a.studentId!),
          assignedAt: a.assignedAt.toISOString(),
          notes: a.notes,
          scope: "assigned" as const,
        }));

  sendResponse(res, 200, "Mentor dashboard loaded.", {
    scope: canReadAll ? "all_students" : "assigned_only",
    assignedStudents: students,
    permissions: req.auth.permissions,
  });
});

export const getMentorStudentDetail = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { studentId } = req.params as { studentId: string };
  const student = await User.findById(studentId);
  if (!student) {
    throw ApiError.notFound("Student record not found.", "STUDENT_NOT_FOUND");
  }
  const { permissions: studentPerms } = await resolveRolePermissions(student.role);
  if (!studentPerms.includes("dashboard:student")) {
    throw ApiError.notFound("Student record not found.", "STUDENT_NOT_FOUND");
  }

  const [readiness, interviews, simulations, streak, globalEntry, assignment] = await Promise.all([
    PlacementReadiness.findOne({ userId: student._id }).lean(),
    InterviewReport.find({ userId: student._id })
      .sort({ generatedAt: -1 })
      .limit(5)
      .select("overallScore attemptedCount totalQuestions strongAreas weakAreas generatedAt")
      .lean(),
    CompanyInterviewReport.find({ userId: student._id })
      .sort({ generatedAt: -1 })
      .limit(5)
      .select("companyName targetRole overallScore attemptedCount totalQuestions generatedAt")
      .lean(),
    UserStreak.findOne({ userId: student._id }).lean(),
    LeaderboardEntry.findOne({
      userId: student._id,
      scope: "global",
      periodKey: "all",
      category: "all",
    }).lean(),
    MentorAssignment.findOne({
      mentorId: req.auth.user._id,
      studentId: student._id,
      status: "active",
    }).lean(),
  ]);

  sendResponse(res, 200, "Student record retrieved.", {
    student: toSafeUser(student),
    performance: {
      readiness: readiness
        ? {
            overallScore: readiness.overallScore,
            classification: readiness.classification,
            isHighPotential: readiness.isHighPotential,
            calculatedAt: readiness.calculatedAt.toISOString(),
          }
        : null,
      interviews: interviews.map((r) => ({
        id: String(r._id),
        overallScore: r.overallScore,
        attemptedCount: r.attemptedCount,
        totalQuestions: r.totalQuestions,
        strongAreas: r.strongAreas.slice(0, 3),
        weakAreas: r.weakAreas.slice(0, 3),
        generatedAt: r.generatedAt.toISOString(),
      })),
      simulations: simulations.map((r) => ({
        id: String(r._id),
        companyName: r.companyName,
        targetRole: r.targetRole,
        overallScore: r.overallScore,
        attemptedCount: r.attemptedCount,
        totalQuestions: r.totalQuestions,
        generatedAt: r.generatedAt.toISOString(),
      })),
      arena: {
        totalXp: globalEntry?.totalXp ?? 0,
        level: globalEntry?.level ?? 1,
        challengesCompleted: globalEntry?.challengesCompleted ?? 0,
        averageScore: globalEntry?.averageScore ?? 0,
        currentStreak: streak?.currentStreak ?? 0,
      },
    },
    assignment: assignment
      ? {
          id: String(assignment._id),
          notes: assignment.notes,
          assignedAt: assignment.assignedAt.toISOString(),
        }
      : null,
  });
});

export const updateMentorStudentFeedback = asyncHandler(async (req: Request, res: Response) => {
  if (!req.auth) throw ApiError.unauthorized();
  const { studentId } = req.params as { studentId: string };
  const { notes } = req.body as { notes: string };

  const assignment = await MentorAssignment.findOne({
    mentorId: req.auth.user._id,
    studentId,
    status: "active",
  });
  if (!assignment) {
    throw ApiError.notFound(
      "Active mentor-student assignment not found for your account.",
      "ASSIGNMENT_NOT_FOUND"
    );
  }

  assignment.notes = notes;
  await assignment.save();

  await recordAuditLog({
    req,
    action: "mentor.feedback_updated",
    resourceType: "mentor_assignment",
    resourceId: String(assignment._id),
    outcome: "success",
    details: { studentId, noteLength: notes.length },
  });

  sendResponse(res, 200, "Mentor feedback saved.", {
    assignment: {
      id: String(assignment._id),
      notes: assignment.notes,
      assignedAt: assignment.assignedAt.toISOString(),
    },
  });
});

export const getAdminDashboard = asyncHandler(async (_req: Request, res: Response) => {
  const [
    totalUsers,
    activeUsers,
    studentsCount,
    mentorsCount,
    adminsCount,
    activeSessionsCount,
    activeAssignmentsCount,
    rolesCount,
    permissionsCount,
    auditLogsCount,
    deniedAccessCount,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isActive: true }),
    User.countDocuments({ role: "student" }),
    User.countDocuments({ role: "mentor" }),
    User.countDocuments({ role: "administrator" }),
    Session.countDocuments({ isRevoked: false, expiresAt: { $gt: new Date() } }),
    MentorAssignment.countDocuments({ status: "active" }),
    Role.countDocuments({ isActive: true }),
    Permission.countDocuments(),
    AuditLog.countDocuments(),
    AuditLog.countDocuments({ outcome: "denied" }),
  ]);

  sendResponse(res, 200, "Admin dashboard metrics loaded.", {
    metrics: {
      totalUsers,
      activeUsers,
      studentsCount,
      mentorsCount,
      adminsCount,
      activeSessionsCount,
      activeAssignmentsCount,
      rolesCount,
      permissionsCount,
      auditLogsCount,
      deniedAccessCount,
    },
  });
});
