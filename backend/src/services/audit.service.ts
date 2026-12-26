import type { Request } from "express";
import type mongoose from "mongoose";
import { AuditLog, type AuditOutcome } from "../models";
import { extractClientIp } from "../utils/device";

export async function recordAuditLog(params: {
  req?: Request;
  actorId?: mongoose.Types.ObjectId | string | null;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  outcome?: AuditOutcome;
  details?: Record<string, unknown>;
}): Promise<void> {
  const actor = params.req?.auth?.user;

  await AuditLog.create({
    actorId: params.actorId ?? (actor ? actor._id : null),
    actorEmail: params.actorEmail ?? actor?.email ?? "anonymous",
    actorRole: params.actorRole ?? actor?.role ?? "none",
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId ?? null,
    outcome: params.outcome ?? "success",
    details: params.details,
    ipAddress: params.req ? extractClientIp(params.req) : "system",
    userAgent: params.req ? String(params.req.headers["user-agent"] ?? "").slice(0, 512) : "system",
  });
}
