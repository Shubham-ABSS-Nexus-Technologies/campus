import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { sendEmail } from "@/lib/email";
import { logAudit } from "@/lib/audit";
import { cuidOrIdSchema, parseValidatedJson } from "@/lib/validation";

const remindSchema = z.object({
  studentId: cuidOrIdSchema,
  invoiceNumber: z.string().trim().min(1).max(100),
  dueAmount: z.coerce.number().finite().positive().max(100_000_000),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.ACCOUNTANT]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "ONLINE_PAYMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const parsed = await parseValidatedJson(req, remindSchema);
    if (!parsed.ok) return parsed.response;
    const { studentId, invoiceNumber, dueAmount } = parsed.data;

    const student = await prisma.studentProfile.findFirst({
      where: { id: String(studentId), schoolId },
      include: {
        user: { select: { email: true } },
        parents: { include: { parent: { include: { user: { select: { email: true } } } } } },
        school: { select: { name: true } },
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const recipient = student.parents[0]?.parent?.user?.email ?? student.user?.email;
    if (recipient) {
      await sendEmail({
        to: recipient,
        subject: `Fee Due Reminder (${invoiceNumber}) — ${student.school.name}`,
        html: `<p>Dear Parent/Student,</p><p>This is a gentle reminder for pending fee invoice <strong>${invoiceNumber}</strong> for <strong>${student.firstName} ${student.lastName}</strong>.</p><p>Pending Balance: <strong>₹${Number(dueAmount).toLocaleString("en-IN")}</strong>.</p><p>Please settle the dues via your CampusCore Parent/Student Portal.</p>`,
      });
    }

    void logAudit({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "FEE_REMINDER_SENT",
      entityId: student.id,
      newData: { invoiceNumber, dueAmount, recipient: recipient ?? "NO_EMAIL" },
    });

    return NextResponse.json({ ok: true, sentTo: recipient ?? null });
  } catch {
    return NextResponse.json({ error: "Failed to send reminder" }, { status: 400 });
  }
}
