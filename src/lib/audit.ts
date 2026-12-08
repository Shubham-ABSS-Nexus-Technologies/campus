import { AuditAction, Prisma } from "@prisma/client";
import { prisma } from "./prisma";

interface AuditParams {
  schoolId: string;
  userId: string;
  action: AuditAction;
  entityType: string;
  entityId: string;
  previousData?: unknown;
  newData?: unknown;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Writes an immutable audit log entry for sensitive operations
 * (fee overrides, marks edits, admission approvals, etc.).
 */
export async function recordAuditLog(params: AuditParams) {
  return prisma.auditLog.create({
    data: {
      schoolId: params.schoolId,
      userId: params.userId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      previousData: params.previousData
        ? (params.previousData as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      newData: params.newData
        ? (params.newData as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      reason: params.reason,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    },
  });
}
