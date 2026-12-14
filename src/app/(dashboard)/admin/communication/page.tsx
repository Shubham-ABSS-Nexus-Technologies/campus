import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AdminCommunicationClient } from "@/components/modules/AdminCommunicationClient";

export default async function AdminCommunicationPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [school, notices] = await Promise.all([
    prisma.school.findUnique({ where: { id: schoolId }, select: { whatsappEnabled: true } }),
    prisma.notice.findMany({ where: { schoolId }, orderBy: { publishedAt: "desc" }, take: 30 }),
  ]);

  return (
    <AdminCommunicationClient
      whatsappEnabled={school?.whatsappEnabled ?? false}
      initialNotices={notices.map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        targetRoles: n.audience,
        publishedAt: n.publishedAt.toISOString(),
      }))}
    />
  );
}
