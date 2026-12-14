import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "./auth";
import { assertTenantId, prisma } from "./prisma";
import type { TenantModuleFlags } from "./institution";

export async function getTeacherContext() {
  const session = await getSession();
  if (!session || (session.role !== Role.TEACHER && session.role !== Role.SCHOOL_ADMIN)) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [school, staff] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: {
        id: true,
        name: true,
        slug: true,
        city: true,
        institutionType: true,
        hasHostel: true,
        hasTransport: true,
        hasCourseRegistration: true,
        hasPlacements: true,
        hasOnlineExam: true,
        hasClubs: true,
        hasLibrary: true,
      },
    }),
    prisma.staffProfile.findFirst({
      where: { schoolId, userId: session.userId },
      include: {
        classTeacherOf: {
          include: {
            classLevel: true,
            _count: { select: { students: true } },
          },
        },
        timetableSlots: {
          include: { section: { include: { classLevel: true } }, subject: true },
          orderBy: [{ dayOfWeek: "asc" }, { periodNumber: "asc" }],
        },
      },
    }),
  ]);

  if (!school) {
    redirect("/login");
  }

  const flags: TenantModuleFlags = {
    institutionType: school.institutionType,
    hasHostel: school.hasHostel,
    hasTransport: school.hasTransport,
    hasCourseRegistration: school.hasCourseRegistration,
    hasPlacements: school.hasPlacements,
    hasOnlineExam: school.hasOnlineExam,
    hasClubs: school.hasClubs,
    hasLibrary: school.hasLibrary,
  };

  return { session, schoolId, school, staff, flags };
}
