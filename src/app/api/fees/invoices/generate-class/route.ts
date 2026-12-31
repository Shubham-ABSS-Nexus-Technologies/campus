import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { generateClassInvoicesCore } from "@/lib/fee-billing";
import { enqueueJob } from "@/lib/queue";
import { logError, observeApi } from "@/lib/logger";
import { withIdempotency } from "@/lib/idempotency";

const bulkGenerateSchema = z.object({
  academicYearId: z.string().min(1),
  classLevelId: z.string().min(1), // "ALL" or specific classLevelId
  title: z.string().trim().min(3).max(120),
  dueDate: z.string().min(4),
  feeHeadIds: z.array(z.string()).optional(),
  includeTransport: z.boolean().default(true),
  transportFeeAmount: z.coerce.number().min(0).default(0),
  applyScholarships: z.boolean().default(true),
  asyncMode: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  return observeApi({ route: "/api/fees/invoices/generate-class", method: "POST" }, async () => {
    try {
      const session = await getSession();
      if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const branchCheck = assertBranchPermission(session, session.schoolId, "fees.collect", {
        allowHomeRoles: [Role.ACCOUNTANT, Role.SCHOOL_ADMIN],
      });
      if (!branchCheck.ok) {
        return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
      }
      const schoolId = assertTenantId(session.schoolId);
      const rawBody = await req.text();

      return withIdempotency(
        req,
        { scope: `POST:/api/fees/invoices/generate-class:${schoolId}:${session.userId}`, rawBody },
        async () => {
          let jsonBody: unknown = {};
          try {
            jsonBody = rawBody ? JSON.parse(rawBody) : {};
          } catch {
            return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
          }

          const parsed = bulkGenerateSchema.safeParse(jsonBody);
          if (!parsed.success) {
            return NextResponse.json({ error: "Invalid class billing parameters." }, { status: 400 });
          }

          const d = parsed.data;
          const activeCount = await prisma.studentProfile.count({
            where: {
              schoolId,
              status: "ACTIVE",
              ...(d.classLevelId !== "ALL" ? { section: { classLevelId: d.classLevelId } } : {}),
            },
          });

          if (activeCount === 0) {
            return NextResponse.json(
              { error: "No active students found in the selected class." },
              { status: 400 }
            );
          }

          if (d.asyncMode || activeCount > 200) {
            const job = await enqueueJob({
              schoolId,
              userId: session.userId,
              type: "BULK_CLASS_INVOICES",
              payload: {
                academicYearId: d.academicYearId,
                classLevelId: d.classLevelId,
                title: d.title,
                dueDate: d.dueDate,
                feeHeadIds: d.feeHeadIds,
                includeTransport: d.includeTransport,
                transportFeeAmount: d.transportFeeAmount,
                applyScholarships: d.applyScholarships,
              },
            });

            return NextResponse.json(
              {
                queued: true,
                jobId: job.id,
                studentCount: activeCount,
                message: `Large class billing (${activeCount} students) queued for background processing (Job #${job.id.slice(-6)}).`,
              },
              { status: 202 }
            );
          }

          const res = await generateClassInvoicesCore({
            schoolId,
            actorUserId: session.userId,
            academicYearId: d.academicYearId,
            classLevelId: d.classLevelId,
            title: d.title,
            dueDate: d.dueDate,
            feeHeadIds: d.feeHeadIds,
            includeTransport: d.includeTransport,
            transportFeeAmount: d.transportFeeAmount,
            applyScholarships: d.applyScholarships,
          });

          if (res.empty) {
            return NextResponse.json(
              { error: "No active students found in the selected class." },
              { status: 400 }
            );
          }

          return NextResponse.json(
            {
              createdCount: res.createdCount,
              skippedCount: res.skippedCount,
              totalBilled: res.totalBilled,
            },
            { status: 201 }
          );
        }
      );
    } catch (err) {
      logError({
        event: "bulk_class_invoice_error",
        error: err instanceof Error ? err.message : String(err),
      });
      return NextResponse.json({ error: "Failed to generate class invoices." }, { status: 500 });
    }
  });
}
