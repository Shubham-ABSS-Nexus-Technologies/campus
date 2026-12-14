import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const body = await req.json();

    if (body.action === "password") {
      const { currentPassword, newPassword, confirmPassword } = body as {
        currentPassword?: string;
        newPassword?: string;
        confirmPassword?: string;
      };

      if (!newPassword || newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      if (newPassword !== confirmPassword) {
        return NextResponse.json(
          { error: "New password and confirmation do not match." },
          { status: 400 }
        );
      }

      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { passwordHash: true },
      });
      if (!user) {
        return NextResponse.json({ error: "User not found." }, { status: 404 });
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
        data: { passwordHash: nextHash },
      });

      return NextResponse.json({ ok: true, message: "Password updated successfully." });
    }

    if (body.action === "notifications") {
      const prefs = body.notificationPrefs ?? {};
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
