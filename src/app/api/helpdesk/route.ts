import { NextRequest, NextResponse } from "next/server";
import { Role, TicketPriority, TicketStatus } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { checkDistributedRateLimit } from "@/lib/rate-limit";
import { assertTenantId, prisma } from "@/lib/prisma";

const ticketSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(5000),
  category: z.string().trim().min(1).max(60).default("GENERAL"),
  priority: z.nativeEnum(TicketPriority).default(TicketPriority.MEDIUM),
});

const patchTicketSchema = z.object({
  id: z.string().trim().min(1),
  status: z.nativeEnum(TicketStatus),
  resolutionNote: z.string().trim().max(2000).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);

    const rl = await checkDistributedRateLimit(
      `helpdesk:${schoolId}:${session.userId}`,
      10,
      3_600_000
    );
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many support tickets submitted. Please wait before opening another." },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = ticketSchema.safeParse(rawBody);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const ticket = await prisma.helpdeskTicket.create({
      data: {
        schoolId,
        createdById: session.userId,
        ...parsed.data,
      },
    });
    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to raise ticket" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const rawBody = await req.json().catch(() => null);
    const parsed = patchTicketSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { id, status, resolutionNote } = parsed.data;

    const updated = await prisma.helpdeskTicket.updateMany({
      where: { id, schoolId },
      data: {
        status,
        ...(resolutionNote !== undefined ? { resolutionNote } : {}),
        assignedToId: session.userId,
      },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED" || msg === "FORBIDDEN") {
      return NextResponse.json(
        { error: msg === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
        { status: msg === "UNAUTHORIZED" ? 401 : 403 }
      );
    }
    return NextResponse.json({ error: "Failed to update ticket" }, { status: 400 });
  }
}
