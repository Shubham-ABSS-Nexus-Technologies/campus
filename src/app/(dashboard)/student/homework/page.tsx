import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentHomeworkClient } from "@/components/student/StudentHomeworkClient";

export default async function StudentHomeworkPage() {
  const { schoolId, student, flags } = await getStudentContext();

  const homeworks = student
    ? await prisma.homework.findMany({
        where: { schoolId, sectionId: student.sectionId },
        include: {
          subject: true,
          submissions: { where: { studentId: student.id } },
        },
        orderBy: { dueDate: "desc" },
      })
    : [];

  return (
    <StudentHomeworkClient
      isCollege={flags.institutionType === "COLLEGE"}
      initialHomeworks={homeworks.map((h) => ({
        id: h.id,
        title: h.title,
        description: h.description,
        subjectName: h.subject.name,
        dueDate: h.dueDate.toISOString(),
        teacherAttachmentUrl: h.attachmentUrls[0] ?? null,
        submitted: h.submissions.length > 0,
        submissionStatus: h.submissions[0]?.status,
        submissionAttachmentUrl: h.submissions[0]?.attachmentUrls?.[0] ?? null,
        submissionNote: h.submissions[0]?.content ?? null,
        teacherFeedback: h.submissions[0]?.feedback ?? null,
      }))}
    />
  );
}
