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
      const roleDefId = String(body.roleDefId ?? "");
      const updated = await prisma.roleDefinition.updateMany({
        where: { id: roleDefId, schoolId },
        data: {
          ...(typeof body.isEnabled === "boolean" ? { isEnabled: body.isEnabled } : {}),
          ...(Array.isArray(body.permissions) ? { permissions: body.permissions } : {}),
        },
      });
      if (updated.count === 0) {
        return NextResponse.json({ error: "Role definition not found in this school." }, { status: 404 });
      }
      await recordAuditLog({
        schoolId,
        userId: session.userId,
        action: "UPDATE",
        entityType: "ROLE_DEFINITION",
        entityId: roleDefId,
        newData: { isEnabled: body.isEnabled, permissions: body.permissions },
      });
      return NextResponse.json({ updated });
    }

    if (body.action === "ASSIGN_USER_ROLE") {
      const targetUserId = String(body.userId ?? "");
      const targetRoleDefId = String(body.roleDefId ?? "");

      const [targetUser, targetRoleDef] = await Promise.all([
        prisma.user.findFirst({ where: { id: targetUserId, schoolId }, select: { id: true } }),
        prisma.roleDefinition.findFirst({ where: { id: targetRoleDefId, schoolId }, select: { id: true } }),
      ]);
      if (!targetUser || !targetRoleDef) {
        return NextResponse.json(
          { error: "Forbidden: User or Role Definition does not belong to your institution." },
          { status: 403 }
        );
      }

      const assignment = await prisma.userRoleAssignment.upsert({
        where: {
          userId_roleDefId: {
            userId: targetUser.id,
            roleDefId: targetRoleDef.id,
          },
        },
        update: {
          departmentName: body.departmentName || null,
          isPrimary: Boolean(body.isPrimary),
        },
        create: {
          schoolId,
          userId: targetUser.id,
          roleDefId: targetRoleDef.id,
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
        newData: { userId: targetUser.id, roleDefId: targetRoleDef.id },
      });
      return NextResponse.json({ assignment }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    console.error("RBAC PATCH error:", err);
    return NextResponse.json({ error: "Failed to update role configuration" }, { status: 400 });
  }
}
