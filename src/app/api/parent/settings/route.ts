import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hashPassword, validateNewPassword, verifyPassword } from "@/lib/password";
import { parseValidatedJson } from "@/lib/validation";

const parentSettingsSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("password"),
    currentPassword: z.string().max(128).optional(),
    newPassword: z.string().min(8).max(128),
    confirmPassword: z.string().min(8).max(128),
  }),
  z.object({
    action: z.literal("notifications"),
    notificationPrefs: z
      .object({
        examAlerts: z.boolean().optional(),
        feeReminders: z.boolean().optional(),
        attendanceUpdates: z.boolean().optional(),
        libraryDueAlerts: z.boolean().optional(),
        campusNotices: z.boolean().optional(),
      })
      .optional()
      .default({}),
  }),
]);

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.PARENT]);
    const parsed = await parseValidatedJson(req, parentSettingsSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    if (body.action === "password") {
      const { currentPassword, newPassword, confirmPassword } = body;

      if (newPassword !== confirmPassword) {
        return NextResponse.json(
          { error: "New password and confirmation do not match." },
          { status: 400 }
        );
      }

      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { passwordHash: true, email: true },
      });
      if (!user) {
        return NextResponse.json({ error: "User not found." }, { status: 404 });
      }

      const policyCheck = validateNewPassword(newPassword, user.email);
      if (!policyCheck.ok) {
        return NextResponse.json({ error: policyCheck.error }, { status: 400 });
      }

      const hasExistingPassword = Boolean(user.passwordHash && user.passwordHash.trim().length > 0);
      if (hasExistingPassword) {
        if (!currentPassword) {
          return NextResponse.json(
            { error: "Please enter your current password." },
            { status: 400 }
          );
        }
        const ok = await verifyPassword(currentPassword, user.passwordHash);
        if (!ok) {
          return NextResponse.json(
            { error: "Current password is incorrect." },
            { status: 403 }
          );
        }
      }

      const nextHash = await hashPassword(newPassword);
      await prisma.user.update({
        where: { id: session.userId },
        data: { passwordHash: nextHash, tokenVersion: { increment: 1 } },
      });

      return NextResponse.json({ ok: true, message: "Password updated successfully." });
    }

    if (body.action === "notifications") {
      const prefs = body.notificationPrefs;
      await prisma.user.update({
        where: { id: session.userId },
        data: {
          notificationPrefs: {
            examAlerts: Boolean(prefs.examAlerts),
            feeReminders: Boolean(prefs.feeReminders),
            attendanceUpdates: Boolean(prefs.attendanceUpdates),
            libraryDueAlerts: Boolean(prefs.libraryDueAlerts),
            campusNotices: Boolean(prefs.campusNotices),
          },
        },
      });
      return NextResponse.json({ ok: true, message: "Notification preferences saved." });
    }

    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to update settings." }, { status: 400 });
  }
}
