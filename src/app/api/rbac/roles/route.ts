import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { SMALL_SCHOOL_CODES, STANDARD_CBSE_CODES } from "@/lib/role-presets";
import { recordAuditLog } from "@/lib/audit";

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const perm = assertBranchPermission(session, schoolId, "roles.configure", {
      allowHomeRoles: [Role.SCHOOL_ADMIN],
    });
    if (!perm.ok) {
      return NextResponse.json({ error: perm.error }, { status: perm.status });
    }
    const body = await req.json();

    if (body.action === "APPLY_PRESET") {
      const mode: string = body.preset;
      await prisma.$transaction(async (tx) => {
        const allRoles = await tx.roleDefinition.findMany({ where: { schoolId } });

        for (const r of allRoles) {
          let enabled = true;
          if (mode === "SMALL_SCHOOL") enabled = SMALL_SCHOOL_CODES.includes(r.code);
          else if (mode === "STANDARD_CBSE") enabled = STANDARD_CBSE_CODES.includes(r.code);
          await tx.roleDefinition.update({
            where: { id: r.id },
            data: { isEnabled: enabled },
          });
        }

        await tx.user.updateMany({
          where: { schoolId },
          data: { tokenVersion: { increment: 1 } },
        });

        await recordAuditLog({
          tx,
          schoolId,
          userId: session.userId,
          action: "UPDATE",
          entityType: "ROLE_PRESET_APPLIED",
          entityId: schoolId,
          newData: { preset: mode },
        });
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "UPDATE_ROLE") {
      const roleDefId = String(body.roleDefId ?? "");
      const updated = await prisma.$transaction(async (tx) => {
        const res = await tx.roleDefinition.updateMany({
          where: { id: roleDefId, schoolId },
          data: {
            ...(typeof body.isEnabled === "boolean" ? { isEnabled: body.isEnabled } : {}),
            ...(Array.isArray(body.permissions) ? { permissions: body.permissions } : {}),
          },
        });
        if (res.count === 0) {
          return res;
        }
        await tx.user.updateMany({
          where: { schoolId, roleAssignments: { some: { roleDefId } } },
          data: { tokenVersion: { increment: 1 } },
        });
        await recordAuditLog({
          tx,
          schoolId,
          userId: session.userId,
          action: "UPDATE",
          entityType: "ROLE_DEFINITION",
          entityId: roleDefId,
          newData: { isEnabled: body.isEnabled, permissions: body.permissions },
        });
        return res;
      });
      if (updated.count === 0) {
        return NextResponse.json({ error: "Role definition not found in this school." }, { status: 404 });
      }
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

      const [assignment] = await prisma.$transaction([
        prisma.userRoleAssignment.upsert({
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
        }),
        prisma.user.update({
          where: { id: targetUser.id },
          data: { tokenVersion: { increment: 1 } },
        }),
      ]);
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

    if (body.action === "REVOKE_USER_ROLE") {
      const targetUserId = String(body.userId ?? "");
      const targetRoleDefId = String(body.roleDefId ?? "");
      if (!targetUserId || !targetRoleDefId) {
        return NextResponse.json({ error: "userId and roleDefId are required." }, { status: 400 });
      }
      const existing = await prisma.userRoleAssignment.findFirst({
        where: { userId: targetUserId, roleDefId: targetRoleDefId, schoolId },
        select: { id: true },
      });
      if (!existing) {
        return NextResponse.json({ error: "Role assignment not found in this school." }, { status: 404 });
      }
      await prisma.$transaction([
        prisma.userRoleAssignment.delete({ where: { id: existing.id } }),
        prisma.user.update({
          where: { id: targetUserId },
          data: { tokenVersion: { increment: 1 } },
        }),
      ]);
      await recordAuditLog({
        schoolId,
        userId: session.userId,
        action: "DELETE",
        entityType: "USER_ROLE_ASSIGNMENT",
        entityId: existing.id,
        previousData: { userId: targetUserId, roleDefId: targetRoleDefId },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    console.error("RBAC PATCH error:", err);
    return NextResponse.json({ error: "Failed to update role configuration" }, { status: 400 });
  }
}
