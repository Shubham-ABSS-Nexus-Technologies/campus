import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { jsonWithEtag, PRIVATE_ETAG_CACHE_CONTROL } from "@/lib/http-cache";

const headSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().optional(),
  isOptional: z.boolean().optional().default(false),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (
      !session ||
      (session.role !== Role.ACCOUNTANT &&
        session.role !== Role.SCHOOL_ADMIN &&
        !hasActivePermission(session, "fees.collect"))
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const feeHeads = await prisma.feeHead.findMany({
      where: { schoolId },
      orderBy: { name: "asc" },
    });
    return jsonWithEtag(
      req,
      { feeHeads },
      { cacheControl: PRIVATE_ETAG_CACHE_CONTROL, vary: "Cookie, Accept-Encoding" }
    );
  } catch {
    return NextResponse.json({ error: "Failed to load fee heads" }, { status: 500 });
  }
}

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
    const parsed = headSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid fee head name is required." }, { status: 400 });
    }

    const feeHead = await prisma.feeHead.upsert({
      where: {
        schoolId_name: {
          schoolId,
          name: parsed.data.name,
        },
      },
      update: {
        description: parsed.data.description,
        isOptional: parsed.data.isOptional,
      },
      create: {
        schoolId,
        name: parsed.data.name,
        description: parsed.data.description,
        isOptional: parsed.data.isOptional,
      },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "FEE_HEAD",
      entityId: feeHead.id,
      newData: parsed.data,
    });

    return NextResponse.json({ feeHead }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to save fee head" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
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
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const usedCount = await prisma.feeInvoiceItem.count({ where: { schoolId, feeHeadId: id } });
    if (usedCount > 0) {
      return NextResponse.json(
        { error: "Cannot delete this fee head because invoices already reference it." },
        { status: 400 }
      );
    }

    await prisma.feeHead.deleteMany({ where: { id, schoolId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete fee head" }, { status: 400 });
  }
}
