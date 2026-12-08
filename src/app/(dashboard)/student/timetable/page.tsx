import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

export default async function StudentTimetablePage() {
  const session = await getSession();
  if (!session || session.role !== Role.STUDENT) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const student = await prisma.studentProfile.findFirst({
    where: { schoolId, userId: session.userId },
  });

  const slots = student
    ? await prisma.timetableSlot.findMany({
        where: { schoolId, sectionId: student.sectionId },
        include: { subject: true, teacher: { include: { user: { select: { name: true } } } } },
        orderBy: [{ dayOfWeek: "asc" }, { periodNumber: "asc" }],
      })
    : [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Class Timetable</h1>
      <Card>
        <CardHeader>
          <CardTitle>Weekly Schedule</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-slate-100">
            {slots.map((slot) => (
              <div key={slot.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <span className="font-semibold text-slate-900">{slot.subject.name}</span>
                  <span className="ml-2 text-xs text-slate-500">by {slot.teacher.user.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{slot.dayOfWeek}</Badge>
                  <Badge variant="default">
                    P{slot.periodNumber} ({slot.startTime}–{slot.endTime})
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
