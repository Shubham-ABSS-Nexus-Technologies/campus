import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { TeacherHomeworkClient } from "@/components/modules/TeacherHomeworkClient";

export default async function TeacherHomeworkPage() {
  const session = await getSession();
  if (!session || (session.role !== Role.TEACHER && session.role !== Role.SCHOOL_ADMIN)) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [sections, subjects, homeworks, notices, leaves] = await Promise.all([
    prisma.section.findMany({
      where: { schoolId },
      include: { classLevel: true },
      orderBy: [{ classLevel: { displayOrder: "asc" } }, { name: "asc" }],
    }),
    prisma.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.homework.findMany({
      where: { schoolId },
      include: { section: { include: { classLevel: true } }, subject: true },
      orderBy: { dueDate: "asc" },
    }),
    prisma.notice.findMany({ where: { schoolId }, orderBy: { publishedAt: "desc" }, take: 15 }),
    prisma.leaveApplication.findMany({
      where: { schoolId },
      include: { applicant: { select: { name: true } }, student: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Homework, Notices &amp; Leave Approvals</h1>
        <p className="text-sm text-slate-500">Post class homework, publish notices, and review student leave requests.</p>
      </div>
      <TeacherHomeworkClient
        sections={sections.map((s) => ({ id: s.id, label: `${s.classLevel.name}-${s.name}` }))}
        subjects={subjects}
        initialHomeworks={homeworks.map((h) => ({
          id: h.id,
          title: h.title,
          description: h.description,
          dueDate: h.dueDate.toISOString().slice(0, 10),
          className: `${h.section.classLevel.name}-${h.section.name}`,
          subjectName: h.subject.name,
        }))}
        initialNotices={notices.map((n) => ({
          id: n.id,
          title: n.title,
          content: n.content,
          publishedAt: n.publishedAt.toISOString().slice(0, 10),
        }))}
        initialLeaves={leaves.map((l) => ({
          id: l.id,
          studentName: l.student ? `${l.student.firstName} ${l.student.lastName}` : l.applicant.name,
          fromDate: l.fromDate.toISOString().slice(0, 10),
          toDate: l.toDate.toISOString().slice(0, 10),
          reason: l.reason,
          status: l.status,
        }))}
      />
    </div>
  );
}
