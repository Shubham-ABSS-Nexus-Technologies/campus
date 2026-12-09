import { redirect } from "next/navigation";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { RoleConfiguratorClient } from "@/components/modules/RoleConfiguratorClient";

export default async function RoleConfiguratorPage() {
  const session = await getSession();
  if (!session || !hasActivePermission(session, "roles.configure")) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [roles, staffUsers] = await Promise.all([
    prisma.roleDefinition.findMany({
      where: { schoolId },
      orderBy: [{ tier: "asc" }, { displayName: "asc" }],
    }),
    prisma.user.findMany({
      where: { schoolId, role: { notIn: ["STUDENT", "PARENT"] } },
      select: {
        id: true,
        name: true,
        email: true,
        roleAssignments: { include: { roleDef: { select: { displayName: true } } } },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">25-Role Matrix &amp; Permission Configurator</h1>
        <p className="text-sm text-slate-500">
          Toggle roles ON/OFF, apply school-size presets, customize granular permissions, and assign multiple roles to staff.
        </p>
      </div>
      <RoleConfiguratorClient
        initialRoles={roles.map((r) => ({
          id: r.id,
          code: r.code,
          displayName: r.displayName,
          tier: r.tier,
          scope: r.scope,
          isEnabled: r.isEnabled,
          permissions: r.permissions,
        }))}
        staffUsers={staffUsers.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          assignedLabels: u.roleAssignments.map((a) => a.roleDef.displayName),
        }))}
      />
    </div>
  );
}
