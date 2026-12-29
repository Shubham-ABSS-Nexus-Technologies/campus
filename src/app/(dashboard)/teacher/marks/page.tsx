import { redirect } from "next/navigation";

export default function TeacherMarksRedirectPage() {
  redirect("/teacher/exams");
}
