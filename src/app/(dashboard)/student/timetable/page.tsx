import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { Utensils } from "lucide-react";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { buildDailyBellSchedule } from "@/lib/timetable-bell";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;

export default async function StudentTimetablePage() {
  const session = await getSession();
  if (!session || session.role !== Role.STUDENT) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [school, student] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: {
        timetablePeriodsPerDay: true,
        timetableStartTime: true,
        timetablePeriodMinutes: true,
        lunchAfterPeriod: true,
        lunchDurationMinutes: true,
      },
    }),
    prisma.studentProfile.findFirst({
      where: { schoolId, userId: session.userId },
      include: { section: { include: { classLevel: true } } },
    }),
  ]);

  const slots = student
    ? await prisma.timetableSlot.findMany({
        where: { schoolId, sectionId: student.sectionId },
        include: { subject: true, teacher: { include: { user: { select: { name: true } } } } },
        orderBy: [{ dayOfWeek: "asc" }, { periodNumber: "asc" }],
      })
    : [];

  const dailyBlocks = buildDailyBellSchedule({
    periodsPerDay: school?.timetablePeriodsPerDay ?? 7,
    startTime: school?.timetableStartTime ?? "08:00",
    periodMinutes: school?.timetablePeriodMinutes ?? 45,
    lunchAfterPeriod: school?.lunchAfterPeriod ?? 4,
    lunchDurationMinutes: school?.lunchDurationMinutes ?? 45,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Class Timetable</h1>
          <p className="text-sm text-slate-500">
            {student ? `${student.section.classLevel.name}-${student.section.name} · ` : ""}
            {dailyBlocks.filter((b) => b.kind === "PERIOD").length} classes/day with{" "}
            {school?.lunchDurationMinutes ?? 45} min lunch break
          </p>
        </div>
        <Badge variant="outline">
          Starts {school?.timetableStartTime ?? "08:00"} · Lunch {school?.lunchDurationMinutes ?? 45} min
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Weekly Schedule Grid</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border border-slate-200 text-xs">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-200 p-2 text-left">Day</th>
                  {dailyBlocks.map((b, idx) =>
                    b.kind === "LUNCH" ? (
                      <th key={`h-lunch-${idx}`} className="border border-amber-200 bg-amber-50 p-2 text-center text-amber-800">
                        <div className="inline-flex items-center gap-1">
                          <Utensils className="h-3 w-3" /> LUNCH
                        </div>
                        <div className="text-[10px] font-normal">{b.startTime}–{b.endTime} ({b.durationMinutes}m)</div>
                      </th>
                    ) : (
                      <th key={`h-p-${b.periodNumber}`} className="border border-slate-200 p-2 text-center">
                        <div>Period {b.periodNumber}</div>
                        <div className="text-[10px] font-normal text-slate-500">{b.startTime}–{b.endTime}</div>
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {DAYS.map((day) => (
                  <tr key={day}>
                    <td className="border border-slate-200 p-2 font-semibold text-slate-700">{day.slice(0, 3)}</td>
                    {dailyBlocks.map((b, idx) => {
                      if (b.kind === "LUNCH") {
                        return (
                          <td key={`${day}-lunch-${idx}`} className="border border-amber-200 bg-amber-50/70 p-2 text-center font-semibold text-amber-700">
                            Lunch
                          </td>
                        );
                      }
                      const sl = slots.find((x) => x.dayOfWeek === day && x.periodNumber === b.periodNumber);
                      return (
                        <td key={`${day}-p-${b.periodNumber}`} className="border border-slate-200 p-2 text-center">
                          {sl ? (
                            <div className="rounded bg-blue-50 p-1.5">
                              <p className="font-semibold text-blue-900">{sl.subject.name}</p>
                              <p className="text-[10px] text-blue-700">{sl.teacher.user.name}</p>
                            </div>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
