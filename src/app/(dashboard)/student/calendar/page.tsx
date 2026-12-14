import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentCalendarClient } from "@/components/student/StudentCalendarClient";

export default async function StudentCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const { session, schoolId, student, flags } = await getStudentContext();

  const [events, clubs] = await Promise.all([
    prisma.campusEvent.findMany({ where: { schoolId }, orderBy: { eventDate: "asc" } }),
    flags.hasClubs
      ? prisma.club.findMany({
          where: { schoolId },
          include: {
            memberships: student ? { where: { studentId: student.id } } : false,
          },
          orderBy: { name: "asc" },
        })
      : [],
  ]);

  return (
    <StudentCalendarClient
      key={`${session.userId}-${params.tab ?? "calendar"}`}
      isCollege={flags.institutionType === "COLLEGE"}
      hasClubs={flags.hasClubs}
      initialTab={params.tab ?? "calendar"}
      canJoinClubs={true}
      events={events.map((e) => ({
        id: e.id,
        title: e.title,
        eventDate: e.eventDate.toISOString(),
        venue: e.venue,
        category: e.category,
      }))}
      initialClubs={clubs.map((c) => ({
        id: c.id,
        name: c.name,
        category: c.category,
        schedule: c.schedule,
        joined: Array.isArray(c.memberships) && c.memberships.length > 0,
      }))}
    />
  );
}
