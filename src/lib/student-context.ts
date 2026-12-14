import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "./auth";
import { assertTenantId, prisma } from "./prisma";
import type { TenantModuleFlags } from "./institution";

export async function getStudentContext() {
  const session = await getSession();
  if (!session || session.role !== Role.STUDENT) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [school, student] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: {
        id: true,
        name: true,
        slug: true,
        board: true,
        city: true,
        logoUrl: true,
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
