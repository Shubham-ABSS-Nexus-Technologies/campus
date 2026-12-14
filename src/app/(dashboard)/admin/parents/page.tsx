import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AdminParentsClient } from "@/components/modules/AdminParentsClient";

export default async function AdminParentsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [parents, students] = await Promise.all([
    prisma.parentProfile.findMany({
      where: { schoolId },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, isActive: true } },
        children: {
          include: {
            student: {
              include: { section: { include: { classLevel: true } } },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.studentProfile.findMany({
      where: { schoolId, status: "ACTIVE" },
      include: { section: { include: { classLevel: true } } },
      orderBy: { firstName: "asc" },
      take: 200,
    }),
  ]);

  return (
    <AdminParentsClient
      initialParents={parents.map((p) => ({
        id: p.id,
        userId: p.userId,
        name: p.user.name,
        email: p.user.email,
        phone: p.user.phone ?? "",
        occupation: p.occupation,
        isActive: p.user.isActive,
        children: p.children.map((c) => ({
          id: c.student.id,
          name: `${c.student.firstName} ${c.student.lastName}`,
          classLabel: `${c.student.section.classLevel.name}-${c.student.section.name}`,
          relationship: c.relationship,
        })),
      }))}
      students={students.map((s) => ({
        id: s.id,
        label: `${s.firstName} ${s.lastName} (${s.section.classLevel.name}-${s.section.name})`,
      }))}
    />
  );
}
