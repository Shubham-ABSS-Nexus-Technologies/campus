import { redirect } from "next/navigation";

export default function StudentHelpdeskRedirectPage() {
  redirect("/student/support?tab=tickets");
}
