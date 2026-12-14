import { redirect } from "next/navigation";
import { getStudentContext } from "@/lib/student-context";
import { StudentCareerClient } from "@/components/student/StudentCareerClient";

export default async function StudentCareerPage() {
  const { flags } = await getStudentContext();
  if (!flags.hasCourseRegistration && !flags.hasPlacements) {
    redirect("/student");
  }

  return (
    <StudentCareerClient
      hasCourseRegistration={flags.hasCourseRegistration}
      hasPlacements={flags.hasPlacements}
    />
  );
}
