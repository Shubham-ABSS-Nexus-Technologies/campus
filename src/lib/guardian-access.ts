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
  studentId: string,
  db: Pick<typeof prisma, "parentProfile"> = prisma
): Promise<ParentOwnershipCheckResult | ParentOwnershipDeniedResult> {
  if (!schoolId || !parentUserId || !studentId) {
    return { ok: false, status: 403, error: "Forbidden" };
  }

  const parent = await db.parentProfile.findFirst({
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
 * Loads linked child student IDs & section IDs for a parent user inside `schoolId`
 * via the canonical ParentProfile -> StudentParent -> StudentProfile relation.
 */
export async function getParentLinkedStudents(
  schoolId: string,
  parentUserId: string
): Promise<Array<{ studentId: string; sectionId: string }>> {
  if (!schoolId || !parentUserId) return [];
  const parent = await prisma.parentProfile.findFirst({
    where: { schoolId, userId: parentUserId },
    select: {
      children: {
        where: { schoolId },
        select: {
          studentId: true,
          student: { select: { sectionId: true } },
        },
      },
    },
  });
  if (!parent) return [];
  return parent.children.map((c) => ({
    studentId: c.studentId,
    sectionId: c.student.sectionId,
  }));
}

export type HomeworkScopeDecision =
  | { allowed: true; empty: true }
  | { allowed: true; empty: false; where: Record<string, unknown> }
  | { allowed: false; status: 403; error: string };

/**
 * Pure role-based homework query scope resolver (shared by API and tests).
 */
export function buildHomeworkRoleScope(params: {
  schoolId: string;
  role: string;
  studentSectionId?: string | null;
  parentSectionIds?: readonly string[];
  teacherStaffId?: string | null;
  teacherSectionIds?: readonly string[];
}): HomeworkScopeDecision {
  const {
    schoolId,
    role,
    studentSectionId,
    parentSectionIds = [],
    teacherStaffId,
    teacherSectionIds = [],
  } = params;

  if (role === "SCHOOL_ADMIN") {
    return { allowed: true, empty: false, where: { schoolId } };
  }

  if (role === "STUDENT") {
    if (!studentSectionId) {
      return { allowed: true, empty: true };
    }
    return { allowed: true, empty: false, where: { schoolId, sectionId: studentSectionId } };
  }

  if (role === "PARENT") {
    const uniqueSections = Array.from(new Set(parentSectionIds.filter(Boolean)));
    if (uniqueSections.length === 0) {
      return { allowed: true, empty: true };
    }
    return {
      allowed: true,
      empty: false,
      where: { schoolId, sectionId: { in: uniqueSections } },
    };
  }

  if (role === "TEACHER") {
    const uniqueSections = Array.from(new Set(teacherSectionIds.filter(Boolean)));
    const orFilters: Record<string, unknown>[] = [];
    if (uniqueSections.length > 0) {
      orFilters.push({ sectionId: { in: uniqueSections } });
    }
    if (teacherStaffId) {
      orFilters.push({ teacherId: teacherStaffId });
    }
    if (orFilters.length === 0) {
      return { allowed: true, empty: true };
    }
    return {
      allowed: true,
      empty: false,
      where: { schoolId, OR: orFilters },
    };
  }

  return { allowed: false, status: 403, error: "Forbidden" };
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
