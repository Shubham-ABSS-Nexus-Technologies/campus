import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { invalidateTenantCache } from "@/lib/tenant-cache";
import { isModuleEnabledForTenant, type SaasModuleKey } from "@/lib/plan-config";
import { isSafeSchoolAssetUrl } from "@/lib/security";

const safeAssetUrlField = z
  .union([z.string().max(1000), z.null()])
  .optional()
  .refine((v) => v === undefined || v === null || isSafeSchoolAssetUrl(v), {
    message: "Invalid image URL.",
  });

const brandingUrlsSchema = z.object({
  logoUrl: safeAssetUrlField,
  loginBgUrl: safeAssetUrlField,
  principalSignature: safeAssetUrlField,
});

const RESERVED_DOMAINS = new Set([
  "campuscore.website",
  "demo.campuscore.website",
  "app.campuscore.website",
  "www.campuscore.website",
  "localhost",
]);

function resolveModuleToggle(
  school: {
    subscriptionPlan?: string | null;
    enabledModules?: string[] | null;
    institutionType?: string | null;
  } | null,
  requested: unknown,
  moduleKey: SaasModuleKey
): boolean | undefined {
  if (typeof requested !== "boolean") return undefined;
  if (!requested) return false;
  return isModuleEnabledForTenant(school, moduleKey) ? true : undefined;
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    const urlValidation = brandingUrlsSchema.safeParse({
      logoUrl: body?.logoUrl,
      loginBgUrl: body?.loginBgUrl,
      principalSignature: body?.principalSignature,
    });
    if (!urlValidation.success) {
      return NextResponse.json(
        { error: "Invalid image URL provided." },
        { status: 400 }
      );
    }

    const prev = await prisma.school.findUnique({ where: { id: schoolId } });
    if (!prev) {
      return NextResponse.json({ error: "School not found" }, { status: 404 });
    }

    let safeCustomDomain: string | null | undefined = undefined;
    if (typeof body.customDomain === "string") {
      const cleaned = body.customDomain.trim().toLowerCase();
      if (!cleaned) {
        safeCustomDomain = null;
      } else if (RESERVED_DOMAINS.has(cleaned) || cleaned.endsWith(".campuscore.website")) {
        return NextResponse.json(
          { error: "Cannot claim reserved CampusCore domain." },
          { status: 400 }
        );
      } else {
        safeCustomDomain = cleaned;
      }
    }

    const minPwd =
      typeof body.minPasswordLength === "number" || typeof body.minPasswordLength === "string"
        ? Math.min(16, Math.max(6, Number(body.minPasswordLength) || 6))
        : undefined;
    const sessionDays =
      typeof body.sessionTtlDays === "number" || typeof body.sessionTtlDays === "string"
        ? Math.min(30, Math.max(1, Number(body.sessionTtlDays) || 7))
        : undefined;
    const visitorRetention =
      typeof body.visitorLogRetentionDays === "number" || typeof body.visitorLogRetentionDays === "string"
        ? Math.min(365, Math.max(30, Math.round(Number(body.visitorLogRetentionDays)) || 90))
        : undefined;

    const hasHostel = resolveModuleToggle(prev, body.hasHostel, "HOSTEL");
    const hasTransport = resolveModuleToggle(prev, body.hasTransport, "TRANSPORT");
    const hasPlacements = resolveModuleToggle(prev, body.hasPlacements, "PLACEMENTS");
    const hasOnlineExam = resolveModuleToggle(prev, body.hasOnlineExam, "ONLINE_EXAMS");
    const hasLibrary = resolveModuleToggle(prev, body.hasLibrary, "LIBRARY");

    const updated = await prisma.school.update({
      where: { id: schoolId },
      data: {
        ...(typeof body.name === "string" && body.name.trim() ? { name: body.name.trim() } : {}),
        ...(typeof body.address === "string" ? { address: body.address } : {}),
        ...(typeof body.affiliationNo === "string" ? { affiliationNo: body.affiliationNo } : {}),
        ...(body.logoUrl !== undefined ? { logoUrl: body.logoUrl?.trim() || null } : {}),
        ...(body.loginBgUrl !== undefined ? { loginBgUrl: body.loginBgUrl?.trim() || null } : {}),
        ...(body.principalSignature !== undefined
          ? { principalSignature: body.principalSignature?.trim() || null }
          : {}),
        ...(typeof body.whatsappEnabled === "boolean"
          ? { whatsappEnabled: body.whatsappEnabled }
          : {}),
        ...(typeof body.phone === "string" && body.phone.trim() ? { phone: body.phone.trim() } : {}),
        ...(typeof body.email === "string" && body.email.trim() ? { email: body.email.trim() } : {}),
        ...(typeof body.primaryColor === "string" && body.primaryColor
          ? { primaryColor: body.primaryColor }
          : {}),
        ...(typeof body.accentColor === "string" && body.accentColor
          ? { accentColor: body.accentColor }
          : {}),
        ...(typeof body.tagline === "string" ? { tagline: body.tagline || null } : {}),
        ...(typeof body.admissionsOpen === "boolean"
          ? { admissionsOpen: body.admissionsOpen }
          : {}),
        ...(safeCustomDomain !== undefined ? { customDomain: safeCustomDomain } : {}),
        ...(hasHostel !== undefined ? { hasHostel } : {}),
        ...(hasTransport !== undefined ? { hasTransport } : {}),
        ...(typeof body.hasCourseRegistration === "boolean"
          ? { hasCourseRegistration: body.hasCourseRegistration }
          : {}),
        ...(hasPlacements !== undefined ? { hasPlacements } : {}),
        ...(hasOnlineExam !== undefined ? { hasOnlineExam } : {}),
        ...(typeof body.hasClubs === "boolean" ? { hasClubs: body.hasClubs } : {}),
        ...(hasLibrary !== undefined ? { hasLibrary } : {}),
        ...(minPwd !== undefined ? { minPasswordLength: minPwd } : {}),
        ...(sessionDays !== undefined ? { sessionTtlDays: sessionDays } : {}),
        ...(typeof body.enforceSecurityHeaders === "boolean"
          ? { enforceSecurityHeaders: body.enforceSecurityHeaders }
          : {}),
        ...(typeof body.showDriverDetailsToParents === "boolean"
          ? { showDriverDetailsToParents: body.showDriverDetailsToParents }
          : {}),
        ...(visitorRetention !== undefined
          ? { visitorLogRetentionDays: visitorRetention }
          : {}),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        address: true,
        affiliationNo: true,
        logoUrl: true,
        loginBgUrl: true,
        principalSignature: true,
        whatsappEnabled: true,
        phone: true,
        email: true,
        primaryColor: true,
        accentColor: true,
        tagline: true,
        admissionsOpen: true,
        institutionType: true,
        hasHostel: true,
        hasTransport: true,
        hasCourseRegistration: true,
        hasPlacements: true,
        hasOnlineExam: true,
        hasClubs: true,
        hasLibrary: true,
        minPasswordLength: true,
        sessionTtlDays: true,
        enforceSecurityHeaders: true,
        showDriverDetailsToParents: true,
        visitorLogRetentionDays: true,
      },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "SCHOOL_SETTINGS",
      entityId: schoolId,
      previousData: { name: prev.name, affiliationNo: prev.affiliationNo },
      newData: { name: updated.name, affiliationNo: updated.affiliationNo },
    });

    invalidateTenantCache(schoolId, prev.slug);
    return NextResponse.json({
      school: updated,
      message: "Institution settings & security policies saved.",
    });
  } catch {
    return NextResponse.json({ error: "Failed to save settings" }, { status: 400 });
  }
}
