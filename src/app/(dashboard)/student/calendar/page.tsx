import { getStudentContext } from "@/lib/student-context";
import { StudentCalendarClient } from "@/components/student/StudentCalendarClient";

export default async function StudentCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const { session, flags } = await getStudentContext();

  return (
    <StudentCalendarClient
      key={`${session.userId}-${params.tab ?? "calendar"}`}
      isCollege={flags.institutionType === "COLLEGE"}
      hasClubs={flags.hasClubs}
      initialTab={params.tab ?? "calendar"}
    />
  );
}
