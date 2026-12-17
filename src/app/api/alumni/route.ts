import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const { currentOrganization, designation, city, linkedinUrl } = await req.json();

    await prisma.alumniProfile.updateMany({
      where: { schoolId, userId: session.userId },
      data: {
        currentOrganization: currentOrganization ? String(currentOrganization).trim() : null,
        designation: designation ? String(designation).trim() : null,
        city: city ? String(city).trim() : null,
        linkedinUrl: linkedinUrl ? String(linkedinUrl).trim() : null,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update alumni profile" }, { status: 400 });
  }
}
