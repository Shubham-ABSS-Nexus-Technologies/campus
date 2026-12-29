import { NextRequest, NextResponse } from "next/server";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";

const ALLOWED_STATUSES = ["APPLIED", "SHORTLISTED", "SELECTED", "REJECTED"] as const;

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "placements.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "PLACEMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const body = await req.json();

    if (!body.companyName || !body.roleTitle || !body.packageText || !body.eligibility || !body.deadline) {
      return NextResponse.json({ error: "All drive fields are required." }, { status: 400 });
    }

    const drive = await prisma.placementDrive.create({
      data: {
        schoolId,
        companyName: String(body.companyName).trim(),
        roleTitle: String(body.roleTitle).trim(),
        packageText: String(body.packageText).trim(),
        eligibility: String(body.eligibility).trim(),
        deadline: new Date(body.deadline),
        isActive: true,
      },
    });

    return NextResponse.json({ drive }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create placement drive" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "placements.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "PLACEMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const body = await req.json();

    if (body.action === "UPDATE_APPLICATION") {
      if (!ALLOWED_STATUSES.includes(body.status)) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      await prisma.placementApplication.updateMany({
        where: { id: String(body.applicationId ?? ""), schoolId },
        data: { status: body.status },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "BULK_UPDATE_APPLICATIONS") {
      const ids = Array.isArray(body.applicationIds) ? body.applicationIds.map(String) : [];
      if (!ids.length || !ALLOWED_STATUSES.includes(body.status)) {
        return NextResponse.json({ error: "Select applications and valid status." }, { status: 400 });
      }
      await prisma.placementApplication.updateMany({
        where: { id: { in: ids }, schoolId },
        data: { status: body.status },
      });
      return NextResponse.json({ ok: true, updatedCount: ids.length });
    }

    if (body.action === "TOGGLE_DRIVE") {
      await prisma.placementDrive.updateMany({
        where: { id: String(body.driveId ?? ""), schoolId },
        data: { isActive: Boolean(body.isActive) },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "EDIT_DRIVE") {
      const driveId = String(body.driveId ?? "");
      const existing = await prisma.placementDrive.findFirst({ where: { id: driveId, schoolId } });
      if (!existing) return NextResponse.json({ error: "Drive not found" }, { status: 404 });

      const updated = await prisma.placementDrive.update({
        where: { id: existing.id },
        data: {
          ...(body.companyName ? { companyName: String(body.companyName).trim() } : {}),
          ...(body.roleTitle ? { roleTitle: String(body.roleTitle).trim() } : {}),
          ...(body.packageText ? { packageText: String(body.packageText).trim() } : {}),
          ...(body.eligibility ? { eligibility: String(body.eligibility).trim() } : {}),
          ...(body.deadline ? { deadline: new Date(body.deadline) } : {}),
        },
      });
      return NextResponse.json({ drive: updated });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to update placement record" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "placements.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) return NextResponse.json({ error: "Missing drive id" }, { status: 400 });

    await prisma.placementDrive.deleteMany({ where: { id, schoolId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete placement drive" }, { status: 400 });
  }
}
