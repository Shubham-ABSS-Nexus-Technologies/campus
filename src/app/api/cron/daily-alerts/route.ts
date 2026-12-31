import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendAbsentAlertEmail, sendEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const auth = req.headers.get("authorization") ?? "";
  if (!cronSecret || auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const inThreeDays = new Date(today.getTime() + 3 * 86400000);

  const [absences, dueInvoices, overdueIssues] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: { date: today, status: "ABSENT" },
      include: {
        school: { select: { id: true, name: true, slug: true } },
        student: {
          include: {
            user: { select: { email: true } },
            parents: { include: { parent: { include: { user: { select: { email: true, name: true } } } } } },
          },
        },
      },
      take: 200,
    }),
    prisma.feeInvoice.findMany({
      where: { status: { in: ["PENDING", "PARTIAL"] }, dueDate: { gte: today, lte: inThreeDays } },
      include: {
        school: { select: { name: true, slug: true } },
        student: {
          include: {
            user: { select: { email: true } },
            parents: { include: { parent: { include: { user: { select: { email: true } } } } } },
          },
        },
      },
      take: 200,
    }),
    prisma.libraryIssue.findMany({
      where: { status: "ISSUED", dueDate: { lt: today } },
      include: {
        school: { select: { name: true } },
        book: { select: { title: true } },
        borrower: { select: { name: true, email: true } },
      },
      take: 200,
    }),
  ]);

  const todayIso = today.toISOString().slice(0, 10);

  const [absRes, feeRes, libRes] = await Promise.all([
    Promise.allSettled(
      absences
        .map((a) => {
          const parent = a.student.parents[0]?.parent?.user;
          const to = parent?.email ?? a.student.user?.email;
          if (!to) return null;
          return sendAbsentAlertEmail({
            parentEmail: to,
            parentName: parent?.name ?? "Parent/Guardian",
            studentName: `${a.student.firstName} ${a.student.lastName}`,
            schoolName: a.school.name,
            date: todayIso,
          });
        })
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
    ),
    Promise.allSettled(
      dueInvoices
        .map((inv) => {
          const to = inv.student.parents[0]?.parent?.user?.email ?? inv.student.user?.email;
          if (!to) return null;
          const dueAmt = Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount));
          return sendEmail({
            to,
            subject: `Upcoming Fee Due (${inv.invoiceNumber}) — ${inv.school.name}`,
            html: `<p>Dear Parent/Student,</p><p>Invoice <strong>${inv.invoiceNumber}</strong> (${inv.title}) of <strong>₹${dueAmt.toLocaleString("en-IN")}</strong> is due on <strong>${inv.dueDate.toISOString().slice(0, 10)}</strong>.</p><p>Please log in at https://${inv.school.slug}.campuscore.website/login to pay online.</p>`,
          });
        })
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
    ),
    Promise.allSettled(
      overdueIssues
        .map((iss) => {
          if (!iss.borrower.email) return null;
          return sendEmail({
            to: iss.borrower.email,
            subject: `Library Book Overdue: ${iss.book.title}`,
            html: `<p>Hello <strong>${iss.borrower.name}</strong>,</p><p>Your borrowed book <strong>${iss.book.title}</strong> from ${iss.school.name} was due on ${iss.dueDate.toISOString().slice(0, 10)}. Please return it soon to avoid additional overdue fines.</p>`,
          });
        })
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
    ),
  ]);

  const absenteeAlertsSent = absRes.filter((r) => r.status === "fulfilled").length;
  const feeRemindersSent = feeRes.filter((r) => r.status === "fulfilled").length;
  const libraryOverdueSent = libRes.filter((r) => r.status === "fulfilled").length;

  // Enforce per-school front-desk visitor_logs retention policy (default 90d, min 30d)
  let visitorLogsPurged = 0;
  const activeSchools = await prisma.school.findMany({
    where: { isActive: true },
    select: { id: true, visitorLogRetentionDays: true },
  });
  for (const s of activeSchools) {
    const retentionDays = Math.min(365, Math.max(30, s.visitorLogRetentionDays || 90));
    const cutoff = new Date(Date.now() - retentionDays * 86400000);
    const purged = await prisma.visitorLog.deleteMany({
      where: { schoolId: s.id, checkInAt: { lt: cutoff } },
    });
    visitorLogsPurged += purged.count;
  }

  return NextResponse.json({
    ok: true,
    summary: { absenteeAlertsSent, feeRemindersSent, libraryOverdueSent, visitorLogsPurged },
  });
}
