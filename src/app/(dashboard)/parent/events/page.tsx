import { getParentContext } from "@/lib/parent-context";
import { ChildSwitcher } from "@/components/parent/ChildSwitcher";
import { StudentCalendarClient } from "@/components/student/StudentCalendarClient";

export default async function ParentEventsPage() {
  const { children, activeChild, flags } = await getParentContext();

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
      />
    </div>
  );
}
