import { NextRequest, NextResponse } from "next/server";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { SMALL_SCHOOL_CODES, STANDARD_CBSE_CODES } from "@/lib/role-presets";
import { recordAuditLog } from "@/lib/audit";

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "roles.configure")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body.action === "APPLY_PRESET") {
      const mode: string = body.preset;
      const allRoles = await prisma.roleDefinition.findMany({ where: { schoolId } });

      for (const r of allRoles) {
        let enabled = true;
        if (mode === "SMALL_SCHOOL") enabled = SMALL_SCHOOL_CODES.includes(r.code);
        else if (mode === "STANDARD_CBSE") enabled = STANDARD_CBSE_CODES.includes(r.code);
        await prisma.roleDefinition.update({
          where: { id: r.id },
          data: { isEnabled: enabled },
        });
      }

      await recordAuditLog({
        schoolId,
        userId: session.userId,
        action: "UPDATE",
        entityType: "ROLE_PRESET_APPLIED",
        entityId: schoolId,
        newData: { preset: mode },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "UPDATE_ROLE") {
      const updated = await prisma.roleDefinition.updateMany({
        where: { id: body.roleDefId, schoolId },
        data: {
          ...(typeof body.isEnabled === "boolean" ? { isEnabled: body.isEnabled } : {}),
          ...(Array.isArray(body.permissions) ? { permissions: body.permissions } : {}),
        },
      });
      await recordAuditLog({
        schoolId,
        userId: session.userId,
        action: "UPDATE",
        entityType: "ROLE_DEFINITION",
        entityId: body.roleDefId,
        newData: { isEnabled: body.isEnabled, permissions: body.permissions },
      });
      return NextResponse.json({ updated });
    }

    if (body.action === "ASSIGN_USER_ROLE") {
      const assignment = await prisma.userRoleAssignment.upsert({
        where: {
          userId_roleDefId: {
            userId: body.userId,
            roleDefId: body.roleDefId,
          },
        },
        update: {
          departmentName: body.departmentName || null,
          isPrimary: Boolean(body.isPrimary),
        },
        create: {
          schoolId,
          userId: body.userId,
          roleDefId: body.roleDefId,
          branchId: schoolId,
          departmentName: body.departmentName || null,
          isPrimary: Boolean(body.isPrimary),
        },
      });
      await recordAuditLog({
        schoolId,
        userId: session.userId,
        action: "CREATE",
        entityType: "USER_ROLE_ASSIGNMENT",
        entityId: assignment.id,
        newData: { userId: body.userId, roleDefId: body.roleDefId },
      });
      return NextResponse.json({ assignment }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    console.error("RBAC PATCH error:", err);
    return NextResponse.json({ error: "Failed to update role configuration" }, { status: 400 });
  }
}
