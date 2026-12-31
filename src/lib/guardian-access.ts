import { randomInt } from "node:crypto";
import { prisma } from "./prisma";

const GATE_PASS_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export interface ParentOwnershipCheckResult {
  ok: true;
  studentId: string;
}

export interface ParentOwnershipDeniedResult {
  ok: false;
  status: 403;
  error: string;
}

/**
 * Verifies via ParentProfile -> StudentParent -> StudentProfile that the
 * requesting parent user owns `studentId` within `schoolId`.
 */
export async function assertParentOwnsStudent(
  schoolId: string,
  parentUserId: string,
  studentId: string
): Promise<ParentOwnershipCheckResult | ParentOwnershipDeniedResult> {
  if (!schoolId || !parentUserId || !studentId) {
    return { ok: false, status: 403, error: "Forbidden" };
  }

  const parent = await prisma.parentProfile.findFirst({
    where: { schoolId, userId: parentUserId },
    select: {
      id: true,
      children: {
        where: { schoolId, studentId },
        select: { studentId: true },
        take: 1,
      },
    },
  });

  if (!parent || parent.children.length === 0) {
    return { ok: false, status: 403, error: "Forbidden" };
  }

  return { ok: true, studentId };
}

/**
 * Pure check for whether a parent's child ID set permits access to `studentId`.
 */
export function parentHasLinkedStudent(
  linkedStudentIds: readonly string[],
  targetStudentId: string | null | undefined
): boolean {
  if (!targetStudentId) return false;
  return linkedStudentIds.includes(targetStudentId);
}

/**
 * Generates a cryptographically random gate pass code (>= 8 random chars
 * from an unambiguous uppercase/digit alphabet excluding 0, O, 1, I).
 */
export function generateGatePassCode(prefix: "VP" | "GP", length = 10): string {
  const randomCount = Math.max(length, 8);
  let body = "";
  for (let i = 0; i < randomCount; i++) {
    body += GATE_PASS_ALPHABET[randomInt(0, GATE_PASS_ALPHABET.length)];
  }
  return `${prefix}-${body}`;
}
