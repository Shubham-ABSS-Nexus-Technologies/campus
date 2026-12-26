import { FeeFrequency, InvoiceStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const ANNUAL_MULTIPLIER: Record<FeeFrequency, number> = {
  MONTHLY: 12,
  QUARTERLY: 4,
  HALF_YEARLY: 2,
  ANNUAL: 1,
  ONE_TIME: 1,
};

export async function createFullYearInvoiceForStudent(
  schoolId: string,
  studentId: string,
  options?: {
    title?: string;
    dueDate?: Date;
    transportAnnualAmount?: number;
    applyScholarships?: boolean;
  }
) {
  const student = await prisma.studentProfile.findFirst({
    where: { id: studentId, schoolId },
    include: {
      section: { select: { classLevelId: true, classLevel: { select: { name: true } } } },
      academicYear: { select: { id: true, name: true, endDate: true } },
    },
  });
  if (!student) return { created: false as const, reason: "Student not found" };

  const title = options?.title?.trim() || `Full Academic Year Fee (${student.academicYear.name})`;
  const existing = await prisma.feeInvoice.findFirst({
    where: { schoolId, studentId: student.id, title },
  });
  if (existing) {
    return { created: false as const, reason: "Full-year invoice already exists for this academic year." };
  }

  const [structures, concessions, transportFeeHead] = await Promise.all([
    prisma.feeStructure.findMany({
      where: {
        schoolId,
        academicYearId: student.academicYearId,
        classLevelId: student.section.classLevelId,
      },
      include: { feeHead: true },
    }),
    options?.applyScholarships !== false
      ? prisma.feeConcession.findMany({ where: { schoolId, studentId: student.id } })
      : Promise.resolve([]),
    options?.transportAnnualAmount && options.transportAnnualAmount > 0
      ? prisma.feeHead.upsert({
          where: { schoolId_name: { schoolId, name: "Transport Fee" } },
          update: {},
          create: { schoolId, name: "Transport Fee", description: "School bus route fee" },
        })
      : Promise.resolve(null),
  ]);

  const items: Array<{ feeHeadId: string; amount: number }> = structures.map((s) => {
    const mult = ANNUAL_MULTIPLIER[s.frequency] ?? 1;
    return {
      feeHeadId: s.feeHeadId,
      amount: Math.round(Number(s.amount) * mult * 100) / 100,
    };
  });

  if (
    transportFeeHead &&
    options?.transportAnnualAmount &&
    options.transportAnnualAmount > 0 &&
    !items.some((i) => i.feeHeadId === transportFeeHead.id)
  ) {
    items.push({
      feeHeadId: transportFeeHead.id,
      amount: Math.round(options.transportAnnualAmount * 100) / 100,
    });
  }

  const baseAmount = items.reduce((sum, i) => sum + i.amount, 0);
  if (baseAmount <= 0 || items.length === 0) {
    return {
      created: false as const,
      reason: `No fee structures configured yet for ${student.section.classLevel.name}.`,
    };
  }

  let discountAmount = 0;
  for (const c of concessions) {
    if (c.discountType === "PERCENTAGE") {
      discountAmount += (baseAmount * Math.min(100, Math.max(0, c.discountValue))) / 100;
    } else {
      discountAmount += Math.max(0, c.discountValue);
    }
  }
  discountAmount = Math.min(baseAmount, Math.round(discountAmount * 100) / 100);
  const totalAmount = Math.max(0, Math.round((baseAmount - discountAmount) * 100) / 100);

  const count = await prisma.feeInvoice.count({ where: { schoolId } });
  const invoiceNumber = `INV-${new Date().getFullYear()}-${String(count + 1).padStart(5, "0")}`;

  const invoice = await prisma.feeInvoice.create({
    data: {
      schoolId,
      academicYearId: student.academicYearId,
      studentId: student.id,
      invoiceNumber,
      title,
      dueDate: options?.dueDate ?? new Date(Date.now() + 15 * 86400000),
      baseAmount,
      discountAmount,
      totalAmount,
      status: totalAmount === 0 ? InvoiceStatus.PAID : InvoiceStatus.PENDING,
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

  return { created: true as const, invoice };
}
