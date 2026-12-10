import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SuperAdminSettingsClient } from "@/components/modules/SuperAdminSettingsClient";

export default async function SuperAdminSettingsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SUPER_ADMIN) {
    redirect("/login");
  }

  const admins = await prisma.user.findMany({
    where: { role: Role.SUPER_ADMIN },
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <SuperAdminSettingsClient
      initialAdmins={admins.map((a) => ({
        ...a,
        lastLoginAt: a.lastLoginAt ? a.lastLoginAt.toISOString() : null,
        createdAt: a.createdAt.toISOString(),
      }))}
      currentUserId={session.userId}
    />
  );
}
