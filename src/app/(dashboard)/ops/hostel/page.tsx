import { redirect } from "next/navigation";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { HostelClient } from "@/components/modules/HostelClient";

export default async function HostelPage() {
  const session = await getSession();
  if (!session || !hasActivePermission(session, "hostel.manage")) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [rooms, allocations, students] = await Promise.all([
    prisma.hostelRoom.findMany({ where: { schoolId }, orderBy: [{ blockName: "asc" }, { roomNumber: "asc" }] }),
    prisma.hostelAllocation.findMany({
      where: { schoolId },
      include: { room: true, student: true },
    }),
    prisma.studentProfile.findMany({
      where: { schoolId, status: "ACTIVE" },
      orderBy: { firstName: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Hostel &amp; Warden Desk</h1>
        <p className="text-sm text-slate-500">Manage hostel rooms, student bed allocations, and outpass roll call.</p>
      </div>
      <HostelClient
        rooms={rooms}
        allocations={allocations.map((a) => ({
          id: a.id,
          studentName: `${a.student.firstName} ${a.student.lastName}`,
          roomLabel: `${a.room.blockName} #${a.room.roomNumber}`,
          bedNumber: a.bedNumber,
          outpassStatus: a.outpassStatus,
        }))}
        students={students.map((s) => ({ id: s.id, name: `${s.firstName} ${s.lastName} (${s.admissionNumber})` }))}
      />
    </div>
  );
}
