import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { ParentGatePassClient } from "@/components/modules/ParentGatePassClient";

export default async function ParentGatePassPage() {
  const session = await getSession();
  if (!session || session.role !== Role.PARENT) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [parent, passes] = await Promise.all([
    prisma.parentProfile.findFirst({
      where: { schoolId, userId: session.userId },
      include: { children: { include: { student: { include: { section: { include: { classLevel: true } } } } } } },
    }),
    prisma.gatePass.findMany({
      where: { schoolId, requestedById: session.userId },
      include: { student: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Early-Leave QR Gate Pass</h1>
        <p className="text-sm text-slate-500">Request an approved QR pass for your ward&apos;s early pickup.</p>
      </div>
      <ParentGatePassClient
        childrenList={(parent?.children ?? []).map((c) => ({
          id: c.student.id,
          label: `${c.student.firstName} ${c.student.lastName} (${c.student.section.classLevel.name}-${c.student.section.name})`,
        }))}
        initialPasses={passes.map((p) => ({
          id: p.id,
          passCode: p.passCode,
          studentName: p.student ? `${p.student.firstName} ${p.student.lastName}` : "Ward",
          purpose: p.purpose,
          status: p.status,
          validUntil: p.validUntil.toISOString(),
        }))}
      />
    </div>
  );
}
