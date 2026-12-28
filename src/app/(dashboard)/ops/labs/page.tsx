import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { LabsClient } from "@/components/modules/LabsClient";

export default async function LabsPage() {
  const session = await getSession();
  if (!session || !hasActivePermission(session, "lab.manage")) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [assets, bookings, sections, teachers] = await Promise.all([
    prisma.labAsset.findMany({ where: { schoolId }, orderBy: [{ labName: "asc" }, { itemName: "asc" }] }),
    prisma.labBooking.findMany({ where: { schoolId }, orderBy: { slotDate: "desc" }, take: 80 }),
    prisma.section.findMany({
      where: { schoolId },
      include: { classLevel: true },
      orderBy: [{ classLevel: { displayOrder: "asc" } }, { name: "asc" }],
    }),
    prisma.user.findMany({
      where: { schoolId, role: Role.TEACHER, isActive: true },
      select: { name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const classOptions = sections.map((s) => `${s.classLevel.name}-${s.name}`);
  const teacherOptions = teachers.map((t) => t.name);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Lab Equipment &amp; Practical Slots</h1>
        <p className="text-sm text-slate-500">
          Manage Physics, Chemistry, Biology, Computer &amp; STEM lab assets, maintenance status, and clash-free practical slots.
        </p>
      </div>
      <LabsClient
        assets={assets.map((a) => ({
          id: a.id,
          labName: a.labName,
          itemName: a.itemName,
          quantity: a.quantity,
          condition: a.condition,
        }))}
        bookings={bookings.map((b) => ({
          id: b.id,
          labName: b.labName,
          className: b.className,
          teacherName: b.teacherName,
          slotDate: b.slotDate.toISOString().slice(0, 10),
          slotTime: b.slotTime,
          topic: b.topic,
        }))}
        classOptions={classOptions}
        teacherOptions={teacherOptions}
      />
    </div>
  );
}
