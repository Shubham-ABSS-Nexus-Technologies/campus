import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "./auth";
import { assertTenantId, prisma } from "./prisma";
import type { TenantModuleFlags } from "./institution";

export async function getParentContext() {
  const session = await getSession();
  if (!session || session.role !== Role.PARENT) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [school, parent, cookieStore] = await Promise.all([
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
    prisma.parentProfile.findFirst({
      where: { schoolId, userId: session.userId },
      include: {
        user: { select: { name: true, email: true, phone: true } },
        children: {
          include: {
            student: {
              include: {
                section: { include: { classLevel: true, academicYear: true } },
                transport: { include: { route: true } },
              },
            },
          },
        },
      },
    }),
    cookies(),
  ]);

  if (!school) {
    redirect("/login");
  }

  const children = parent?.children.map((c) => ({
    relationship: c.relationship,
    student: c.student,
  })) ?? [];

  const savedChildId = cookieStore.get("campuscore_active_child")?.value;
  const activeChild =
    children.find((c) => c.student.id === savedChildId)?.student ??
    children[0]?.student ??
    null;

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

  return { session, schoolId, school, parent, children, activeChild, flags };
}
