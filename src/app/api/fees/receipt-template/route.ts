import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const schema = z.object({
  receiptTemplateUrl: z.string().nullable().optional(),
  receiptHeaderText: z.string().max(300).nullable().optional(),
  receiptFooterText: z.string().max(400).nullable().optional(),
  receiptLayoutMode: z.enum(["CAMPUSCORE_DEFAULT", "HEADER_BANNER", "FULL_WATERMARK", "CLASSIC"]).optional(),
});

export async function POST(req: NextRequest) {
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
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid receipt template settings." }, { status: 400 });
    }

    const updated = await prisma.school.update({
      where: { id: schoolId },
      data: {
        receiptTemplateUrl: parsed.data.receiptTemplateUrl ?? null,
        receiptHeaderText: parsed.data.receiptHeaderText ?? null,
        receiptFooterText: parsed.data.receiptFooterText ?? null,
        receiptLayoutMode: parsed.data.receiptLayoutMode ?? "HEADER_BANNER",
      },
      select: {
        id: true,
        receiptTemplateUrl: true,
        receiptHeaderText: true,
        receiptFooterText: true,
        receiptLayoutMode: true,
      },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "RECEIPT_TEMPLATE",
      entityId: schoolId,
      newData: parsed.data,
    });

    return NextResponse.json({ school: updated });
  } catch (err) {
    console.error("Receipt template update error:", err);
    return NextResponse.json({ error: "Failed to save bill format." }, { status: 500 });
  }
}
