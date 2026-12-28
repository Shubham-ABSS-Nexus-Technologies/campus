import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { toMonthKey } from "@/lib/fee-schedule";

const bulkGenerateSchema = z.object({
  academicYearId: z.string().min(1),
  classLevelId: z.string().min(1), // "ALL" or specific classLevelId
  title: z.string().trim().min(3).max(120),
  dueDate: z.string().min(4),
  feeHeadIds: z.array(z.string()).optional(),
  includeTransport: z.boolean().default(true),
  transportFeeAmount: z.coerce.number().min(0).default(0),
  applyScholarships: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (
      !session ||
      (session.role !== Role.ACCOUNTANT &&
        session.role !== Role.SCHOOL_ADMIN &&
        !hasActivePermission(session, "fees.collect"))
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const parsed = bulkGenerateSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid class billing parameters." }, { status: 400 });
    }

    const {
      academicYearId,
      classLevelId,
      title,
      dueDate,
      feeHeadIds,
      includeTransport,
      transportFeeAmount,
      applyScholarships,
    } = parsed.data;

    const [structures, students, concessions, existingInvoices, transportFeeHead] = await Promise.all([
      prisma.feeStructure.findMany({
        where: {
          schoolId,
          academicYearId,
          ...(classLevelId !== "ALL" ? { classLevelId } : {}),
          ...(feeHeadIds && feeHeadIds.length > 0 ? { feeHeadId: { in: feeHeadIds } } : {}),
        },
        include: { feeHead: true },
      }),
      prisma.studentProfile.findMany({
        where: {
          schoolId,
          status: "ACTIVE",
          ...(classLevelId !== "ALL" ? { section: { classLevelId } } : {}),
        },
        include: {
          section: { select: { classLevelId: true } },
          hostelAllocations: { select: { id: true }, take: 1 },
          transport: { include: { route: { select: { isActive: true, monthlyFee: true } } } },
        },
      }),
      applyScholarships
        ? prisma.feeConcession.findMany({ where: { schoolId } })
        : Promise.resolve([]),
      prisma.feeInvoice.findMany({
        where: { schoolId, title },
        select: { studentId: true },
      }),
      includeTransport
        ? prisma.feeHead.upsert({
            where: { schoolId_name: { schoolId, name: "Transport Fee" } },
            update: {},
            create: { schoolId, name: "Transport Fee", description: "School bus route fee" },
          })
        : Promise.resolve(null),
    ]);

    if (students.length === 0) {
      return NextResponse.json({ error: "No active students found in the selected class." }, { status: 400 });
    }

    const existingStudentSet = new Set(existingInvoices.map((i) => i.studentId));
    const structuresByClass = new Map<string, Array<{ feeHeadId: string; amount: number }>>();
    for (const s of structures) {
      const list = structuresByClass.get(s.classLevelId) ?? [];
      list.push({ feeHeadId: s.feeHeadId, amount: Number(s.amount) });
      structuresByClass.set(s.classLevelId, list);
    }

    const concessionsByStudent = new Map<string, Array<{ discountType: string; discountValue: number }>>();
    for (const c of concessions) {
      const list = concessionsByStudent.get(c.studentId) ?? [];
      list.push({ discountType: c.discountType, discountValue: c.discountValue });
      concessionsByStudent.set(c.studentId, list);
    }

    let invoiceSeq = await prisma.feeInvoice.count({ where: { schoolId } });
    const parsedDueDate = new Date(dueDate);
    let createdCount = 0;
    let skippedCount = 0;
    let totalBilled = 0;

    await prisma.$transaction(async (tx) => {
      for (const stu of students) {
        if (existingStudentSet.has(stu.id)) {
          skippedCount++;
          continue;
        }
        // Respect student joining month: do not bill a month before admissionDate
        if (toMonthKey(parsedDueDate) < toMonthKey(stu.admissionDate)) {
          skippedCount++;
          continue;
        }

        const isHostelResident = stu.hostelAllocations.length > 0;
        const items = [...(structuresByClass.get(stu.section.classLevelId) ?? [])].filter(
          (item) => !(isHostelResident && transportFeeHead && item.feeHeadId === transportFeeHead.id)
        );
        const studentTransportAmt = stu.transport
          ? Number(stu.transport.monthlyFee ?? stu.transport.route.monthlyFee ?? transportFeeAmount)
          : 0;
        if (
          !isHostelResident &&
          includeTransport &&
          transportFeeHead &&
          studentTransportAmt > 0 &&
          stu.transport?.route?.isActive &&
          !items.some((i) => i.feeHeadId === transportFeeHead.id)
        ) {
          items.push({
            feeHeadId: transportFeeHead.id,
            amount: studentTransportAmt,
          });
        }

        const baseAmount = items.reduce((sum, item) => sum + item.amount, 0);
        if (baseAmount <= 0 || items.length === 0) {
          skippedCount++;
          continue;
        }

        let discountAmount = 0;
        if (applyScholarships) {
          const stuConcessions = concessionsByStudent.get(stu.id) ?? [];
          for (const con of stuConcessions) {
            if (con.discountType === "PERCENTAGE") {
              discountAmount += (baseAmount * Math.min(100, Math.max(0, con.discountValue))) / 100;
            } else {
              discountAmount += Math.max(0, con.discountValue);
            }
          }
          discountAmount = Math.min(baseAmount, Math.round(discountAmount * 100) / 100);
        }

        const totalAmount = Math.max(0, Math.round((baseAmount - discountAmount) * 100) / 100);
        invoiceSeq++;
        const invoiceNumber = `INV-${new Date().getFullYear()}-${String(invoiceSeq).padStart(5, "0")}`;

        await tx.feeInvoice.create({
          data: {
            schoolId,
            academicYearId: stu.academicYearId,
            studentId: stu.id,
            invoiceNumber,
            title,
            dueDate: parsedDueDate,
            baseAmount,
            discountAmount,
            totalAmount,
            status: totalAmount === 0 ? "PAID" : "PENDING",
            paidAmount: 0,
            items: {
              create: items.map((item) => ({
                schoolId,
                feeHeadId: item.feeHeadId,
                amount: item.amount,
              })),
            },
          },
        });

        createdCount++;
        totalBilled += totalAmount;
      }
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "BULK_CLASS_INVOICES",
      entityId: classLevelId,
      newData: { title, createdCount, skippedCount, totalBilled },
    });

    return NextResponse.json({ createdCount, skippedCount, totalBilled }, { status: 201 });
  } catch (err) {
    console.error("Bulk class invoice generation error:", err);
    return NextResponse.json({ error: "Failed to generate class invoices." }, { status: 500 });
  }
}
