import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { PtmSchedulerClient } from "@/components/modules/PtmSchedulerClient";

export default async function PtmPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [slots, teachers] = await Promise.all([
    prisma.ptmSlot.findMany({ where: { schoolId }, orderBy: [{ date: "asc" }, { startTime: "asc" }], take: 50 }),
    prisma.user.findMany({ where: { schoolId, role: { in: [Role.TEACHER, Role.SCHOOL_ADMIN] } }, select: { id: true, name: true } }),
  ]);

  const teacherMap = new Map(teachers.map((t) => [t.id, t.name]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Parent-Teacher Meeting (PTM) Scheduler</h1>
        <p className="text-sm text-slate-500">Publish faculty availability and book 1-on-1 parent-teacher meeting slots.</p>
      </div>
      <PtmSchedulerClient
        canPublish={session.role === Role.TEACHER || session.role === Role.SCHOOL_ADMIN}
        canBook={session.role === Role.PARENT || session.role === Role.SCHOOL_ADMIN}
        initialSlots={slots.map((s) => ({
          id: s.id,
          teacherName: teacherMap.get(s.teacherId) ?? "Faculty",
          date: s.date.toISOString().slice(0, 10),
          startTime: s.startTime,
          endTime: s.endTime,
          meetingMode: s.meetingMode,
          status: s.status,
        }))}
      />
    </div>
  );
}
