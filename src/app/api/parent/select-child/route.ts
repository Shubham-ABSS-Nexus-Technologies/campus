import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertParentOwnsStudent } from "@/lib/guardian-access";
import { getRequestProto } from "@/lib/host";
import { assertTenantId } from "@/lib/prisma";
import { cuidOrIdSchema, parseValidatedJson } from "@/lib/validation";

const ACTIVE_CHILD_COOKIE = "campuscore_active_child";
const selectChildSchema = z.object({
  studentId: cuidOrIdSchema,
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.PARENT]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = await parseValidatedJson(req, selectChildSchema);
    if (!parsed.ok) return parsed.response;
    const { studentId } = parsed.data;

    const ownership = await assertParentOwnsStudent(schoolId, session.userId, studentId);
    if (!ownership.ok) {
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
