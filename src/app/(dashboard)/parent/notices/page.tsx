import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { StudentParentHubClient } from "@/components/modules/StudentParentHubClient";

export default async function ParentNoticesPage() {
  const session = await getSession();
  if (!session || session.role !== Role.PARENT) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const parent = await prisma.parentProfile.findFirst({
    where: { schoolId, userId: session.userId },
    include: { children: { include: { student: true } } },
  });
  const firstChild = parent?.children[0]?.student;

  const [homeworks, notices, leaves] = await Promise.all([
    firstChild
      ? prisma.homework.findMany({
          where: { schoolId, sectionId: firstChild.sectionId },
          include: { subject: true },
          orderBy: { dueDate: "asc" },
        })
      : [],
    prisma.notice.findMany({ where: { schoolId }, orderBy: { publishedAt: "desc" }, take: 10 }),
    prisma.leaveApplication.findMany({
      where: { schoolId, applicantUserId: session.userId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Notices, Homework &amp; Leave Requests</h1>
      <StudentParentHubClient
        homeworks={homeworks.map((h) => ({
          id: h.id,
          title: h.title,
          description: h.description,
          dueDate: h.dueDate.toISOString().slice(0, 10),
          subjectName: h.subject.name,
        }))}
        notices={notices.map((n) => ({
          id: n.id,
          title: n.title,
          content: n.content,
          publishedAt: n.publishedAt.toISOString().slice(0, 10),
        }))}
        initialLeaves={leaves.map((l) => ({
          id: l.id,
          fromDate: l.fromDate.toISOString().slice(0, 10),
          toDate: l.toDate.toISOString().slice(0, 10),
          reason: l.reason,
          status: l.status,
        }))}
        studentId={firstChild?.id}
      />
    </div>
  );
}
