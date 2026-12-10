import { Prisma, SubjectType } from "@prisma/client";
import { ROLE_PRESETS_25 } from "./role-presets";

const DEFAULT_CLASSES = [
  { name: "Nursery", order: -2 },
  { name: "LKG", order: -1 },
  { name: "UKG", order: 0 },
  ...Array.from({ length: 12 }, (_, i) => ({
    name: `Class ${i + 1}`,
    order: i + 1,
  })),
];

const DEFAULT_SUBJECTS = [
  { name: "English", code: "ENG-101", type: SubjectType.CORE },
  { name: "Mathematics", code: "MATH-101", type: SubjectType.CORE },
  { name: "Science", code: "SCI-101", type: SubjectType.CORE },
  { name: "Social Studies", code: "SST-101", type: SubjectType.CORE },
  { name: "Hindi", code: "HIN-101", type: SubjectType.CORE },
  { name: "Computer Science", code: "CS-101", type: SubjectType.CO_SCHOLASTIC },
];

/**
 * Idempotently provisions standard K-12 defaults for a school:
 * - Current Academic Year (2026-2027)
 * - ClassLevels (Nursery - Class 12)
 * - Sections A & B for every class
 * - 6 Core Subjects
 * - 2 Standard Exam Terms (Term 1 & Term 2)
 * - 25 RBAC Role Definitions
 */
export async function provisionSchoolDefaults(
  tx: Prisma.TransactionClient,
  schoolId: string
) {
  let academicYear = await tx.academicYear.findFirst({
    where: { schoolId, isCurrent: true },
  });
  if (!academicYear) {
    academicYear = await tx.academicYear.create({
      data: {
        schoolId,
        name: "2026-2027",
        startDate: new Date("2026-04-01"),
        endDate: new Date("2027-03-31"),
        isCurrent: true,
      },
    });
  }

  await tx.classLevel.createMany({
    data: DEFAULT_CLASSES.map((c) => ({
      schoolId,
      name: c.name,
      displayOrder: c.order,
    })),
    skipDuplicates: true,
  });

  const classLevels = await tx.classLevel.findMany({
    where: { schoolId },
    select: { id: true },
  });

  await tx.section.createMany({
    data: classLevels.flatMap((cl) => [
      {
        schoolId,
        academicYearId: academicYear.id,
        classLevelId: cl.id,
        name: "A",
        capacity: 40,
      },
      {
        schoolId,
        academicYearId: academicYear.id,
        classLevelId: cl.id,
        name: "B",
        capacity: 40,
      },
    ]),
    skipDuplicates: true,
  });

  await tx.subject.createMany({
    data: DEFAULT_SUBJECTS.map((s) => ({
      schoolId,
      name: s.name,
      code: s.code,
      type: s.type,
    })),
    skipDuplicates: true,
  });

  await tx.examTerm.createMany({
    data: [
      {
        schoolId,
        academicYearId: academicYear.id,
        name: "Term 1 (Half-Yearly)",
        startDate: new Date("2026-09-15"),
        endDate: new Date("2026-09-30"),
      },
      {
        schoolId,
        academicYearId: academicYear.id,
        name: "Term 2 (Annual)",
        startDate: new Date("2027-03-01"),
        endDate: new Date("2027-03-20"),
      },
    ],
    skipDuplicates: true,
  });

  await tx.roleDefinition.createMany({
    data: ROLE_PRESETS_25.map((preset) => ({
      schoolId,
      code: preset.code,
      displayName: preset.displayName,
      tier: preset.tier,
      scope: preset.scope,
      isEnabled: preset.defaultEnabled,
      isSystemPreset: true,
      permissions: preset.permissions,
    })),
    skipDuplicates: true,
  });
}
