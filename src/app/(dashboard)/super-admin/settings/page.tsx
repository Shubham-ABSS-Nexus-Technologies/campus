import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCachedPlatformBranding } from "@/lib/tenant-cache";
import { SuperAdminSettingsClient } from "@/components/modules/SuperAdminSettingsClient";

export default async function SuperAdminSettingsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SUPER_ADMIN) {
    redirect("/login");
  }

  const [admins, platformBranding] = await Promise.all([
    prisma.user.findMany({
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
    }),
    getCachedPlatformBranding(),
  ]);

  return (
    <SuperAdminSettingsClient
      initialAdmins={admins.map((a) => ({
        ...a,
        lastLoginAt: a.lastLoginAt ? a.lastLoginAt.toISOString() : null,
        createdAt: a.createdAt.toISOString(),
      }))}
      currentUserId={session.userId}
      initialBranding={{
        platformName: platformBranding.platformName,
        logoUrl: platformBranding.logoUrl ?? "",
        loginBgUrl: platformBranding.loginBgUrl ?? "",
        primaryColor: platformBranding.primaryColor,
      }}
    />
  );
}
