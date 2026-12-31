import { prisma } from "./prisma";

/**
 * Validates that a user-supplied URL is either a relative local upload/asset path
 * or an explicit http(s) URL, blocking javascript:, data:, vbscript:, etc.
 */
export function isSafeHttpOrUploadUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || !rawUrl.trim()) return true;
  const val = rawUrl.trim();
  if (val.startsWith("/api/uploads/") || val.startsWith("/images/")) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Stricter validation for school branding URLs: allows only https:// URLs or
 * local app upload/asset paths (/api/uploads/, /images/), plus empty/null to clear.
 */
export function isSafeSchoolAssetUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || !rawUrl.trim()) return true;
  const val = rawUrl.trim();
  if (!isSafeHttpOrUploadUrl(val)) return false;
  if (val.startsWith("/api/uploads/") || val.startsWith("/images/")) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function getTeacherAccessScope(schoolId: string, userId: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const staff = await prisma.staffProfile.findFirst({
    where: { schoolId, userId },
    select: {
      id: true,
      classTeacherOf: { select: { id: true, classLevelId: true } },
      timetableSlots: {
        select: {
          sectionId: true,
          subjectId: true,
          section: { select: { classLevelId: true } },
        },
      },
    },
  });

  if (!staff) {
    return {
      staffId: null as string | null,
      assignedSectionIds: new Set<string>(),
      assignedClassLevelIds: new Set<string>(),
      classTeacherClassLevelIds: new Set<string>(),
      assignedSubjectIds: new Set<string>(),
    };
  }

  const substitutions = await prisma.teacherSubstitution.findMany({
    where: { schoolId, substituteTeacherId: staff.id, date: today },
    select: {
      timetableSlot: {
        select: {
          sectionId: true,
          subjectId: true,
          section: { select: { classLevelId: true } },
        },
      },
    },
  });

  const assignedSectionIds = new Set<string>();
  const assignedClassLevelIds = new Set<string>();
  const classTeacherClassLevelIds = new Set<string>();
  const assignedSubjectIds = new Set<string>();

  for (const sec of staff.classTeacherOf) {
    assignedSectionIds.add(sec.id);
    assignedClassLevelIds.add(sec.classLevelId);
    classTeacherClassLevelIds.add(sec.classLevelId);
  }
  for (const slot of staff.timetableSlots) {
    assignedSectionIds.add(slot.sectionId);
    assignedClassLevelIds.add(slot.section.classLevelId);
    assignedSubjectIds.add(slot.subjectId);
  }
  for (const sub of substitutions) {
    assignedSectionIds.add(sub.timetableSlot.sectionId);
    assignedClassLevelIds.add(sub.timetableSlot.section.classLevelId);
    assignedSubjectIds.add(sub.timetableSlot.subjectId);
  }

  return {
    staffId: staff.id,
    assignedSectionIds,
    assignedClassLevelIds,
    classTeacherClassLevelIds,
    assignedSubjectIds,
  };
}

export function canTeacherAccessSection(
  scope: { assignedSectionIds: ReadonlySet<string> },
  sectionId: string
): boolean {
  return scope.assignedSectionIds.has(sectionId);
}
