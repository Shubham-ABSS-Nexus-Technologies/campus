import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";

const ALLOWED_STATUSES = ["APPLIED", "SHORTLISTED", "SELECTED", "REJECTED"] as const;

function parseFutureOrTodayDate(raw: string): Date | null {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  const startOfTodayUtc = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  if (d.getTime() < startOfTodayUtc.getTime()) return null;
  return d;
}

const createDriveSchema = z.object({
  companyName: z.string().trim().min(2, "Company name must be 2-150 characters.").max(150),
  roleTitle: z.string().trim().min(2, "Role title must be 2-150 characters.").max(150),
  packageText: z.string().trim().min(1, "Package details are required.").max(200),
  eligibility: z.string().trim().min(1, "Eligibility criteria are required.").max(1000),
  deadline: z.string().trim().min(1, "Deadline is required."),
});

const updateAppSchema = z.object({
  action: z.literal("UPDATE_APPLICATION"),
  applicationId: z.string().trim().min(1),
  status: z.enum(ALLOWED_STATUSES),
});

const bulkUpdateAppSchema = z.object({
  action: z.literal("BULK_UPDATE_APPLICATIONS"),
  applicationIds: z.array(z.string().trim().min(1)).min(1),
  status: z.enum(ALLOWED_STATUSES),
});

const editDriveSchema = z.object({
  action: z.literal("EDIT_DRIVE"),
  driveId: z.string().trim().min(1),
  companyName: z.string().trim().min(2).max(150).optional(),
  roleTitle: z.string().trim().min(2).max(150).optional(),
  packageText: z.string().trim().min(1).max(200).optional(),
  eligibility: z.string().trim().min(1).max(1000).optional(),
  deadline: z.string().trim().min(1).optional(),
});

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

    const parsed = createDriveSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "All drive fields are required." },
        { status: 400 }
      );
    }

    const deadlineDate = parseFutureOrTodayDate(parsed.data.deadline);
    if (!deadlineDate) {
      return NextResponse.json(
        { error: "Deadline must be a valid date today or in the future." },
        { status: 400 }
      );
    }

    const drive = await prisma.placementDrive.create({
      data: {
        schoolId,
        companyName: parsed.data.companyName,
        roleTitle: parsed.data.roleTitle,
        packageText: parsed.data.packageText,
        eligibility: parsed.data.eligibility,
        deadline: deadlineDate,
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
      const parsed = updateAppSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      await prisma.placementApplication.updateMany({
        where: { id: parsed.data.applicationId, schoolId },
        data: { status: parsed.data.status },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "BULK_UPDATE_APPLICATIONS") {
      const parsed = bulkUpdateAppSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Select applications and valid status." }, { status: 400 });
      }
      await prisma.placementApplication.updateMany({
        where: { id: { in: parsed.data.applicationIds }, schoolId },
        data: { status: parsed.data.status },
      });
      return NextResponse.json({ ok: true, updatedCount: parsed.data.applicationIds.length });
    }

    if (body.action === "TOGGLE_DRIVE") {
      await prisma.placementDrive.updateMany({
        where: { id: String(body.driveId ?? ""), schoolId },
        data: { isActive: Boolean(body.isActive) },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "EDIT_DRIVE") {
      const parsed = editDriveSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid drive update input." },
          { status: 400 }
        );
      }

      let parsedDeadline: Date | undefined;
      if (parsed.data.deadline !== undefined) {
        const d = new Date(parsed.data.deadline);
        if (Number.isNaN(d.getTime())) {
          return NextResponse.json({ error: "Invalid deadline date." }, { status: 400 });
        }
        parsedDeadline = d;
      }

      const existing = await prisma.placementDrive.findFirst({
        where: { id: parsed.data.driveId, schoolId },
      });
      if (!existing) return NextResponse.json({ error: "Drive not found" }, { status: 404 });

      const updated = await prisma.placementDrive.update({
        where: { id: existing.id },
        data: {
          ...(parsed.data.companyName !== undefined ? { companyName: parsed.data.companyName } : {}),
          ...(parsed.data.roleTitle !== undefined ? { roleTitle: parsed.data.roleTitle } : {}),
          ...(parsed.data.packageText !== undefined ? { packageText: parsed.data.packageText } : {}),
          ...(parsed.data.eligibility !== undefined ? { eligibility: parsed.data.eligibility } : {}),
          ...(parsedDeadline !== undefined ? { deadline: parsedDeadline } : {}),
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
    const modCheck = await assertSchoolModuleEnabled(schoolId, "PLACEMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) return NextResponse.json({ error: "Missing drive id" }, { status: 400 });

    await prisma.placementDrive.deleteMany({ where: { id, schoolId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete placement drive" }, { status: 400 });
  }
}
