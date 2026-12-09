import { redirect } from "next/navigation";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { LabsClient } from "@/components/modules/LabsClient";

export default async function LabsPage() {
  const session = await getSession();
  if (!session || !hasActivePermission(session, "lab.manage")) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [assets, bookings] = await Promise.all([
    prisma.labAsset.findMany({ where: { schoolId }, orderBy: [{ labName: "asc" }, { itemName: "asc" }] }),
    prisma.labBooking.findMany({ where: { schoolId }, orderBy: { slotDate: "desc" }, take: 30 }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Lab Equipment &amp; Practical Slots</h1>
        <p className="text-sm text-slate-500">Manage Physics, Chemistry &amp; Computer lab inventory and class bookings.</p>
      </div>
      <LabsClient
        assets={assets}
        bookings={bookings.map((b) => ({
          id: b.id,
          labName: b.labName,
          className: b.className,
          teacherName: b.teacherName,
          slotDate: b.slotDate.toISOString().slice(0, 10),
          slotTime: b.slotTime,
          topic: b.topic,
        }))}
      />
    </div>
  );
}
