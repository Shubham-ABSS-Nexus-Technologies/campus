import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

export default async function TeacherTimetablePage() {
  const session = await getSession();
  if (!session || session.role !== Role.TEACHER) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const staff = await prisma.staffProfile.findFirst({
    where: { schoolId, userId: session.userId },
    include: {
      timetableSlots: {
        include: { section: { include: { classLevel: true } }, subject: true },
        orderBy: [{ dayOfWeek: "asc" }, { periodNumber: "asc" }],
      },
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">My Weekly Timetable</h1>
      <Card>
        <CardHeader>
          <CardTitle>Assigned Periods</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-slate-100">
            {staff?.timetableSlots.map((slot) => (
              <div key={slot.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <span className="font-semibold text-slate-900">{slot.subject.name}</span>
                  <span className="ml-2 text-slate-500">
                    ({slot.section.classLevel.name} - {slot.section.name})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{slot.dayOfWeek}</Badge>
                  <Badge variant="default">
                    P{slot.periodNumber} ({slot.startTime}–{slot.endTime})
                  </Badge>
                </div>
              </div>
            ))}
            {(!staff || staff.timetableSlots.length === 0) && (
              <p className="text-sm text-slate-500">No timetable slots assigned yet.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
