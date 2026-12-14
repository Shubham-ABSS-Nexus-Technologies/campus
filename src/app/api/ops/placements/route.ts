import { NextRequest, NextResponse } from "next/server";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "placements.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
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
    const body = await req.json();

    if (body.action === "UPDATE_APPLICATION") {
      const allowedStatuses = ["APPLIED", "SHORTLISTED", "SELECTED", "REJECTED"];
      if (!allowedStatuses.includes(body.status)) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      await prisma.placementApplication.updateMany({
        where: { id: body.applicationId, schoolId },
        data: { status: body.status },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "TOGGLE_DRIVE") {
      await prisma.placementDrive.updateMany({
        where: { id: body.driveId, schoolId },
        data: { isActive: Boolean(body.isActive) },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to update placement record" }, { status: 400 });
  }
}
