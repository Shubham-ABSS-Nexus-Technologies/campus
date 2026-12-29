import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getParentContext } from "@/lib/parent-context";
import { ChildSwitcher } from "@/components/parent/ChildSwitcher";
import { StudentParentHubClient } from "@/components/modules/StudentParentHubClient";

export default async function ParentNoticesPage() {
  const { session, schoolId, children, activeChild } = await getParentContext();

  const [homeworks, notices, leaves] = await Promise.all([
    activeChild
      ? prisma.homework.findMany({
          where: { schoolId, sectionId: activeChild.sectionId },
          include: { subject: true },
          orderBy: { dueDate: "asc" },
        })
      : [],
    prisma.notice.findMany({
      where: {
        schoolId,
        audience: { has: Role.PARENT },
        ...(activeChild
          ? { OR: [{ targetSectionId: null }, { targetSectionId: activeChild.sectionId }] }
          : {}),
      },
      orderBy: { publishedAt: "desc" },
      take: 20,
    }),
    prisma.leaveApplication.findMany({
      where: {
        schoolId,
        applicantUserId: session.userId,
        ...(activeChild ? { OR: [{ studentId: activeChild.id }, { studentId: null }] } : {}),
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Notices, Homework &amp; Leave Requests</h1>
        <p className="text-sm text-slate-500">
          View ward-specific homework, parent circulars, and submit leave requests.
        </p>
      </div>
      <ChildSwitcher
        activeChildId={activeChild?.id ?? null}
        childrenList={children.map(({ student }) => ({
          id: student.id,
          name: `${student.firstName} ${student.lastName}`,
          classLabel: `${student.section.classLevel.name}-${student.section.name}`,
          rollNumber: student.rollNumber,
        }))}
      />
      <StudentParentHubClient
        key={activeChild?.id ?? "no-child"}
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
        studentId={activeChild?.id}
      />
    </div>
  );
}
