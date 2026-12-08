import { redirect } from "next/navigation";
import Link from "next/link";
import { Role } from "@prisma/client";
import { CheckSquare, Calendar, ArrowRight } from "lucide-react";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

export default async function TeacherDashboard() {
  const session = await getSession();
  if (!session || session.role !== Role.TEACHER) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const staff = await prisma.staffProfile.findFirst({
    where: { schoolId, userId: session.userId },
    include: {
      classTeacherOf: { include: { classLevel: true, _count: { select: { students: true } } } },
      timetableSlots: {
        include: { section: { include: { classLevel: true } }, subject: true },
        orderBy: [{ dayOfWeek: "asc" }, { periodNumber: "asc" }],
      },
      coveringSubstitutions: {
        where: { date: today },
        include: {
          timetableSlot: { include: { section: { include: { classLevel: true } }, subject: true } },
          originalTeacher: { include: { user: { select: { name: true } } } },
        },
      },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Welcome, {session.name}</h1>
        <p className="text-sm text-slate-500">{staff?.designation ?? "Faculty"} · Quick 30-second attendance &amp; timetable</p>
      </div>

      {staff && staff.coveringSubstitutions.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/70">
          <CardHeader>
            <CardTitle className="text-amber-900">Today&apos;s Substitution Assignments</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {staff.coveringSubstitutions.map((sub) => (
              <div key={sub.id} className="flex justify-between">
                <span>
                  <strong>
                    {sub.timetableSlot.section.classLevel.name}-{sub.timetableSlot.section.name}
                  </strong>{" "}
                  · Period {sub.timetableSlot.periodNumber} ({sub.timetableSlot.subject.name})
                </span>
                <Badge variant="warning">Covering for {sub.originalTeacher.user.name}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckSquare className="h-5 w-5 text-blue-600" />
              30-Second Class Attendance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {staff?.classTeacherOf.map((sec) => (
              <div key={sec.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                <div>
                  <p className="font-semibold text-slate-900">
                    {sec.classLevel.name} - Section {sec.name}
                  </p>
                  <p className="text-xs text-slate-500">{sec._count.students} enrolled students</p>
                </div>
                <Link
                  href={`/teacher/attendance?sectionId=${sec.id}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Mark Now <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
            {(!staff || staff.classTeacherOf.length === 0) && (
              <Link
                href="/teacher/attendance"
                className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:underline"
              >
                Open Attendance Register <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-indigo-600" />
              Assigned Timetable
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {staff?.timetableSlots.slice(0, 5).map((slot) => (
              <div key={slot.id} className="flex items-center justify-between text-sm border-b border-slate-100 pb-2">
                <div>
                  <span className="font-medium text-slate-900">{slot.subject.name}</span>
                  <span className="text-slate-500"> · {slot.section.classLevel.name}-{slot.section.name}</span>
                </div>
                <Badge variant="outline">
                  {slot.dayOfWeek.slice(0, 3)} · {slot.startTime}
                </Badge>
              </div>
            ))}
            {(!staff || staff.timetableSlots.length === 0) && (
              <p className="text-sm text-slate-500">No timetable slots assigned yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
