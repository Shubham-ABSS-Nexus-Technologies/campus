import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hashPassword, validateNewPassword, verifyPassword } from "@/lib/password";

const updateSelfSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  currentPassword: z.string().min(6),
  newPassword: z.string().optional().or(z.literal("")),
});

const createAdminSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string(),
});

export async function GET() {
  try {
    const session = await requireAuth([Role.SUPER_ADMIN]);
    const admins = await prisma.user.findMany({
      where: { role: Role.SUPER_ADMIN },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ admins, currentUserId: session.userId });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "UNAUTHORIZED" ? 401 : 403 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SUPER_ADMIN]);
    const body = await req.json();

    if (body.action === "TOGGLE_ACTIVE") {
      const targetId = String(body.userId ?? "");
      if (!targetId || targetId === session.userId) {
        return NextResponse.json(
          { error: "You cannot deactivate your own active Super Admin account." },
          { status: 400 }
        );
      }
      const target = await prisma.user.findUnique({ where: { id: targetId } });
      if (!target || target.role !== Role.SUPER_ADMIN) {
        return NextResponse.json({ error: "Super Admin not found." }, { status: 404 });
      }
      const nextActive = !target.isActive;
      const updated = await prisma.user.update({
        where: { id: targetId },
        data: {
          isActive: nextActive,
          ...(nextActive ? {} : { tokenVersion: { increment: 1 } }),
        },
        select: { id: true, name: true, email: true, isActive: true },
      });
      return NextResponse.json({ admin: updated });
    }

    const parsed = updateSelfSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please check your inputs (new password must be at least 8 characters)." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const currentUser = await prisma.user.findUnique({
      where: { id: session.userId },
    });
    if (!currentUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const valid = await verifyPassword(d.currentPassword, currentUser.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 403 }
      );
    }

    const normalizedEmail = d.email?.toLowerCase().trim();
    if (normalizedEmail && normalizedEmail !== currentUser.email) {
      const existing = await prisma.user.findFirst({
        where: { email: normalizedEmail, schoolId: null, id: { not: currentUser.id } },
      });
      if (existing) {
        return NextResponse.json(
          { error: "That email is already registered to another Super Admin." },
          { status: 409 }
        );
      }
    }

    let passwordHash: string | undefined;
    if (d.newPassword && d.newPassword.length > 0) {
      const pwCheck = validateNewPassword(d.newPassword, normalizedEmail ?? currentUser.email);
      if (!pwCheck.ok) {
        return NextResponse.json({ error: pwCheck.error }, { status: 400 });
      }
      passwordHash = await hashPassword(d.newPassword);
    }

    const updated = await prisma.user.update({
      where: { id: currentUser.id },
      data: {
        ...(d.name ? { name: d.name.trim() } : {}),
        ...(normalizedEmail ? { email: normalizedEmail } : {}),
        ...(passwordHash ? { passwordHash, tokenVersion: { increment: 1 } } : {}),
      },
      select: { id: true, name: true, email: true, isActive: true },
    });

    return NextResponse.json({ admin: updated });
  } catch (err) {
    console.error("SuperAdmin PATCH error:", err);
    return NextResponse.json({ error: "Failed to update account." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SUPER_ADMIN]);
    const body = await req.json();
    const parsed = createAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Name, valid email, and password (min 8 chars) are required." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const pwCheck = validateNewPassword(parsed.data.password, email);
    if (!pwCheck.ok) {
      return NextResponse.json({ error: pwCheck.error }, { status: 400 });
    }
    const existing = await prisma.user.findFirst({
      where: { email, schoolId: null },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const created = await prisma.user.create({
      data: {
        name: parsed.data.name.trim(),
        email,
        passwordHash,
        role: Role.SUPER_ADMIN,
        schoolId: null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ admin: created }, { status: 201 });
  } catch (err) {
    console.error("SuperAdmin POST error:", err);
    return NextResponse.json({ error: "Failed to create Super Admin." }, { status: 500 });
  }
}
