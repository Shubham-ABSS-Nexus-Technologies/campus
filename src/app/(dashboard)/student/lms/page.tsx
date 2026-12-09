import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { StudentLmsClient } from "@/components/modules/StudentLmsClient";

export default async function StudentLmsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.STUDENT) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const student = await prisma.studentProfile.findFirst({
    where: { schoolId, userId: session.userId },
    include: { section: true },
  });

  const [courses, completed] = await Promise.all([
    student
      ? prisma.lmsCourse.findMany({
          where: { schoolId, classLevelId: student.section.classLevelId, isPublished: true },
          include: {
            chapters: {
              orderBy: { orderIndex: "asc" },
              include: { lessons: { orderBy: { orderIndex: "asc" } } },
            },
          },
        })
      : [],
    student
      ? prisma.lmsProgress.findMany({ where: { schoolId, studentId: student.id } })
      : [],
  ]);

  const completedIds = new Set(completed.map((p) => p.lessonId));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Classroom LMS &amp; Study Material</h1>
        <p className="text-sm text-slate-500">Access chapter-wise PDFs, video lessons, and track your completion progress.</p>
      </div>
      <StudentLmsClient
        courses={courses.map((c) => ({
          id: c.id,
          title: c.title,
          description: c.description ?? "",
          chapters: c.chapters.map((ch) => ({
            id: ch.id,
            title: ch.title,
            lessons: ch.lessons.map((l) => ({
              id: l.id,
              title: l.title,
              contentType: l.contentType,
              contentUrl: l.contentUrl,
              bodyText: l.bodyText,
              completed: completedIds.has(l.id),
            })),
          })),
        }))}
      />
    </div>
  );
}
