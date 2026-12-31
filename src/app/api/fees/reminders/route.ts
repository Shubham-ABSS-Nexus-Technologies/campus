import { NextRequest, NextResponse } from "next/server";
import { InvoiceStatus, Role } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { recordAuditLog } from "@/lib/audit";
import { sendEmail } from "@/lib/mail";
import { sendWhatsAppMessage } from "@/lib/whatsapp";
import { escapeHtml } from "@/lib/security";
import { enqueueJob } from "@/lib/queue";
import { observeApi } from "@/lib/logger";

const reminderSchema = z.object({
  studentId: z.string().min(1).optional(),
  studentIds: z.array(z.string().min(1)).max(200).optional(),
  asyncMode: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  return observeApi({ route: "/api/fees/reminders", method: "POST" }, async () => {
    try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const branchCheck = assertBranchPermission(session, session.schoolId, "fees.collect", {
      allowHomeRoles: [Role.ACCOUNTANT, Role.SCHOOL_ADMIN],
    });
    if (!branchCheck.ok) {
      return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "ONLINE_PAYMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const parsed = reminderSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid student reminder request." }, { status: 400 });
    }

    const ids =
      parsed.data.studentIds && parsed.data.studentIds.length > 0
        ? parsed.data.studentIds
        : parsed.data.studentId
        ? [parsed.data.studentId]
        : [];
    if (ids.length === 0) {
      return NextResponse.json({ error: "Select at least one student." }, { status: 400 });
    }

    if (parsed.data.asyncMode || ids.length > 25) {
      const job = await enqueueJob({
        schoolId,
        userId: session.userId,
        type: "BULK_FEE_REMINDERS",
        payload: { limit: ids.length, studentIds: ids },
      });
      return NextResponse.json(
        {
          queued: true,
          jobId: job.id,
          message: `Queued ${ids.length} fee reminders in background worker.`,
        },
        { status: 202 }
      );
    }

    const [school, students, pendingInvoices] = await Promise.all([
      prisma.school.findUnique({
        where: { id: schoolId },
        select: { name: true, whatsappEnabled: true },
      }),
      prisma.studentProfile.findMany({
        where: { id: { in: ids }, schoolId },
        include: {
          section: { include: { classLevel: true } },
          user: { select: { email: true, phone: true } },
          parents: {
            include: { parent: { include: { user: { select: { email: true, phone: true, name: true } } } } },
            take: 1,
          },
        },
      }),
      prisma.feeInvoice.findMany({
        where: {
          schoolId,
          studentId: { in: ids },
          status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] },
        },
        orderBy: { dueDate: "asc" },
      }),
    ]);

    const invoicesByStudent = new Map<string, typeof pendingInvoices>();
    for (const inv of pendingInvoices) {
      const list = invoicesByStudent.get(inv.studentId) ?? [];
      list.push(inv);
      invoicesByStudent.set(inv.studentId, list);
    }

    const schoolName = school?.name ?? "CampusCore School";
    let sentCount = 0;
    let skippedCount = 0;

    for (const stu of students) {
      const pendingBills = (invoicesByStudent.get(stu.id) ?? [])
        .map((inv) => ({
          title: inv.title,
          balance: Math.max(0, Math.round((Number(inv.totalAmount) - Number(inv.paidAmount)) * 100) / 100),
          dueDate: inv.dueDate.toISOString().slice(0, 10),
        }))
        .filter((b) => b.balance > 0);

      const totalDue = Math.round(pendingBills.reduce((s, b) => s + b.balance, 0) * 100) / 100;
      if (totalDue <= 0) {
        skippedCount++;
        continue;
      }

      const pUser = stu.parents[0]?.parent.user;
      const toEmail = pUser?.email || stu.user.email;
      const toPhone = pUser?.phone || stu.user.phone;
      const parentName = pUser?.name || "Parent / Guardian";
      const billsListHtml = pendingBills
        .slice(0, 6)
        .map(
          (b) =>
            `<li><strong>${escapeHtml(b.title)}</strong> — ₹${b.balance.toLocaleString("en-IN")} (Due: ${b.dueDate})</li>`
        )
        .join("");

      if (toEmail) {
        void sendEmail({
          to: toEmail,
          subject: `Fee Due Reminder: ${stu.firstName} ${stu.lastName} — ₹${totalDue.toLocaleString("en-IN")}`,
          html: `<div style="font-family:sans-serif;max-width:560px;margin:auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
            <div style="background:#0f172a;color:#fff;padding:16px 20px;">
              <h3 style="margin:0;">${escapeHtml(schoolName)} — Fee Payment Reminder</h3>
            </div>
            <div style="padding:20px;color:#1e293b;font-size:14px;line-height:1.5;">
              <p>Dear <strong>${escapeHtml(parentName)}</strong>,</p>
              <p>This is a polite reminder regarding pending school fees for <strong>${escapeHtml(stu.firstName)} ${escapeHtml(stu.lastName)}</strong> (${escapeHtml(stu.section.classLevel.name)}-${escapeHtml(stu.section.name)}, Adm #${escapeHtml(stu.admissionNumber)}).</p>
              <p style="font-size:16px;color:#b91c1c;"><strong>Total Balance Due: ₹${totalDue.toLocaleString("en-IN")}</strong></p>
              <ul>${billsListHtml}</ul>
              <p>Please clear the dues via your Parent Portal or at the School Fee Counter at the earliest.</p>
            </div>
          </div>`,
        });
      }

      if (toPhone) {
        void sendWhatsAppMessage({
          toPhone,
          templateName: "fee_due_reminder",
          bodyText: `${schoolName} Fee Reminder: Balance of INR ${totalDue.toLocaleString("en-IN")} is due for ${stu.firstName} ${stu.lastName} (${stu.admissionNumber}) across ${pendingBills.length} bill(s). Kindly pay via Parent Portal or Fee Desk.`,
          schoolWhatsappEnabled: Boolean(school?.whatsappEnabled),
        });
      }

      if (toEmail || toPhone) {
        sentCount++;
      } else {
        skippedCount++;
      }
    }

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "FEE_DUE_REMINDER",
      entityId: ids.length === 1 ? ids[0] : "BULK_REMINDER",
      newData: { requested: ids.length, sentCount, skippedCount },
    });

    return NextResponse.json({ sentCount, skippedCount });
    } catch (err) {
      console.error("Send fee reminder error:", err);
      return NextResponse.json({ error: "Failed to send fee reminders." }, { status: 500 });
    }
  });
}
