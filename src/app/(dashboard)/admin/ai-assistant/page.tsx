import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AiAssistantClient } from "@/components/modules/AiAssistantClient";

export default async function AdminAiAssistantPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const logs = await prisma.aiGenerationLog.findMany({
    where: { schoolId },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Academic Co-Pilot</h1>
        <p className="text-sm text-slate-500">Generate question papers, lesson plans, and official circulars.</p>
      </div>
      <AiAssistantClient
        initialHistory={logs.map((l) => ({
          id: l.id,
          feature: l.feature,
          provider: l.provider,
          content:
            typeof l.responsePayload === "object" && l.responsePayload && "content" in l.responsePayload
              ? String((l.responsePayload as { content: unknown }).content)
              : JSON.stringify(l.responsePayload),
          createdAt: l.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
