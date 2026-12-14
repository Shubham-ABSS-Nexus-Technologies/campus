import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { getRequestProto } from "@/lib/host";

const ACTIVE_CHILD_COOKIE = "campuscore_active_child";

export async function POST(req: NextRequest) {
  try {
    await requireAuth([Role.PARENT]);
    const { studentId } = (await req.json()) as { studentId?: string };
    if (!studentId) {
      return NextResponse.json({ error: "studentId is required" }, { status: 400 });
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
