import { prisma } from "@/lib/prisma";
import { getParentContext } from "@/lib/parent-context";
import { ChildSwitcher } from "@/components/parent/ChildSwitcher";
import { StudentCalendarClient } from "@/components/student/StudentCalendarClient";

export default async function ParentEventsPage() {
  const { schoolId, children, activeChild, flags } = await getParentContext();

  const [events, clubs] = await Promise.all([
    prisma.campusEvent.findMany({ where: { schoolId }, orderBy: { eventDate: "asc" } }),
    flags.hasClubs
      ? prisma.club.findMany({
          where: { schoolId },
          include: {
            memberships: activeChild ? { where: { studentId: activeChild.id } } : false,
          },
          orderBy: { name: "asc" },
        })
      : [],
  ]);

  return (
    <div className="space-y-6">
      <ChildSwitcher
        activeChildId={activeChild?.id ?? null}
        childrenList={children.map(({ student }) => ({
          id: student.id,
          name: `${student.firstName} ${student.lastName}`,
          classLabel: `${student.section.classLevel.name}-${student.section.name}`,
          rollNumber: student.rollNumber,
        }))}
      />

      <StudentCalendarClient
        isCollege={flags.institutionType === "COLLEGE"}
        hasClubs={flags.hasClubs}
        initialTab="events"
        canJoinClubs={false}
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
    </div>
  );
}
