import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "./auth";
import { assertTenantId, prisma } from "./prisma";
import { getCachedSchoolById } from "./tenant-cache";
import type { TenantModuleFlags } from "./institution";

export async function getStudentContext() {
  const session = await getSession();
  if (!session || session.role !== Role.STUDENT) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [school, student] = await Promise.all([
    getCachedSchoolById(schoolId),
    prisma.studentProfile.findFirst({
      where: { schoolId, userId: session.userId },
      include: {
        section: { include: { classLevel: true, academicYear: true } },
        transport: { include: { route: true } },
        parents: { include: { parent: { include: { user: { select: { name: true, email: true, phone: true } } } } } },
        hostelAllocations: { include: { room: true }, take: 1 },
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

  return { session, schoolId, school, student, flags };
}
