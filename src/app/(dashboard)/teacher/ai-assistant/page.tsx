import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { AiAssistantClient } from "@/components/modules/AiAssistantClient";

export default async function TeacherAiAssistantPage() {
  const { session, schoolId } = await getTeacherContext();

  const logs = await prisma.aiGenerationLog.findMany({
    where: { schoolId, userId: session.userId },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Teaching Co-Pilot</h1>
        <p className="text-sm text-slate-500">Generate question papers, lesson plans, and notices in seconds.</p>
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
