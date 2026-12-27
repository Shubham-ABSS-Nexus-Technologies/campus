import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SuperAdminSandboxUnlocksClient } from "@/components/modules/SuperAdminSandboxUnlocksClient";

export const dynamic = "force-dynamic";

export default async function SuperAdminSandboxUnlocksPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SUPER_ADMIN) redirect("/login");

  const unlocks = await prisma.sandboxUnlock.findMany({
    orderBy: { unlockedAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Live Demo Sandbox Unlocks</h1>
        <p className="text-sm text-slate-500">
          Dedicated log of visitors who unlocked the 24-hour interactive sandbox on demo.campuscore.website (stored separately from Free Demo leads).
        </p>
      </div>
      <SuperAdminSandboxUnlocksClient
        initialUnlocks={unlocks.map((u) => ({
          id: u.id,
          fullName: u.fullName,
          schoolName: u.schoolName,
          phone: u.phone,
          accessCode: u.accessCode,
          ipAddress: u.ipAddress,
          unlockedAt: new Date(u.unlockedAt).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
        }))}
      />
    </div>
  );
}
