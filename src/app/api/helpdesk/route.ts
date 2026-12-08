import { NextRequest, NextResponse } from "next/server";
import { Role, TicketPriority, TicketStatus } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

const ticketSchema = z.object({
  subject: z.string().min(3),
  description: z.string().min(5),
  category: z.string().default("GENERAL"),
  priority: z.nativeEnum(TicketPriority).default(TicketPriority.MEDIUM),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const parsed = ticketSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const ticket = await prisma.helpdeskTicket.create({
      data: {
        schoolId,
        createdById: session.userId,
        ...parsed.data,
      },
    });
    return NextResponse.json({ ticket }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to raise ticket" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { id, status, resolutionNote } = await req.json();

    await prisma.helpdeskTicket.updateMany({
      where: { id, schoolId },
      data: {
        status: status as TicketStatus,
        resolutionNote,
        assignedToId: session.userId,
      },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update ticket" }, { status: 400 });
  }
}
