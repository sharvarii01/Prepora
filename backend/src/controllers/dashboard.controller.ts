import type { Request, Response } from "express";
import {
  AuditLog,
  MentorAssignment,
  Permission,
  Role,
  Session,
  User,
  toSafeUser,
  type IUser,
} from "../models";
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

  const students = canReadAll
    ? (await User.find({ role: "student", isActive: true }).sort({ fullName: 1 })).map((u) => ({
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
  const { studentId } = req.params as { studentId: string };
  const student = await User.findById(studentId);
  if (!student || student.role !== "student") {
    throw ApiError.notFound("Student record not found.", "STUDENT_NOT_FOUND");
  }

  sendResponse(res, 200, "Student record retrieved.", {
    student: toSafeUser(student),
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
