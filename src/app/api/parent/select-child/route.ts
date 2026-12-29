import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { getRequestProto } from "@/lib/host";
import { assertTenantId, prisma } from "@/lib/prisma";

const ACTIVE_CHILD_COOKIE = "campuscore_active_child";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.PARENT]);
    const schoolId = assertTenantId(session.schoolId);
    const { studentId } = (await req.json()) as { studentId?: string };
    if (!studentId) {
      return NextResponse.json({ error: "studentId is required" }, { status: 400 });
    }

    const link = await prisma.studentParent.findFirst({
      where: {
        schoolId,
        studentId,
        parent: { userId: session.userId, schoolId },
      },
      select: { id: true },
    });
    if (!link) {
      return NextResponse.json(
        { error: "Forbidden: Selected student is not linked to your parent account." },
        { status: 403 }
      );
    }

    const response = NextResponse.json({ ok: true, studentId });
    response.cookies.set(ACTIVE_CHILD_COOKIE, studentId, {
      httpOnly: true,
      sameSite: "lax",
      secure: getRequestProto(req.headers) === "https",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
