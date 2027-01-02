import { FeeFrequency, InvoiceStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { listAcademicYearMonths, toMonthKey } from "@/lib/fee-schedule";
import {
  formatInvoiceNumber,
  nextInvoiceSequence,
  runTransactionWithInvoiceNumber,
  withInvoiceNumberRetry,
} from "@/lib/fee/invoice-number";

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
    includeTransport?: boolean;
    applyScholarships?: boolean;
  }
) {
  const student = await prisma.studentProfile.findFirst({
    where: { id: studentId, schoolId },
    include: {
      section: { select: { classLevelId: true, classLevel: { select: { name: true } } } },
      academicYear: { select: { id: true, name: true, startDate: true, endDate: true } },
      hostelAllocations: { select: { id: true }, take: 1 },
      transport: { include: { route: { select: { isActive: true, monthlyFee: true } } } },
    },
  });
  if (!student) return { created: false as const, reason: "Student not found" };

  // Prorate monthly fees based on joining month (admissionDate) inside academic year
  const sessionMonths = listAcademicYearMonths(student.academicYear.startDate, 12);
  const startKey = sessionMonths[0].monthKey;
  const rawJoinKey = toMonthKey(student.admissionDate);
  const effectiveJoinKey = rawJoinKey < startKey ? startKey : rawJoinKey;
  const activeMonthCount = Math.max(
    1,
    sessionMonths.filter((m) => m.monthKey >= effectiveJoinKey).length
  );

  const isHostelResident = student.hostelAllocations.length > 0;
  const hasBusRoute = !isHostelResident && Boolean(student.transport?.route?.isActive);
  const allowTransport = hasBusRoute && options?.includeTransport !== false;
  const studentAnnualTransport =
    allowTransport && student.transport?.route?.isActive
      ? Math.round(
          Number(student.transport.monthlyFee ?? student.transport.route.monthlyFee ?? 0) *
            activeMonthCount *
            100
        ) / 100
      : 0;
  const effectiveTransportAnnual = allowTransport
    ? options?.transportAnnualAmount ?? studentAnnualTransport
    : 0;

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
    effectiveTransportAnnual > 0
      ? prisma.feeHead.upsert({
          where: { schoolId_name: { schoolId, name: "Transport Fee" } },
          update: {},
          create: { schoolId, name: "Transport Fee", description: "School bus route fee" },
        })
      : Promise.resolve(null),
  ]);

  const activeMonths = sessionMonths.filter((m) => m.monthKey >= effectiveJoinKey);
  const items: Array<{ feeHeadId: string; amount: number }> = structures
    .filter((s) => {
      const isTrans = s.feeHead.name.toLowerCase().includes("transport");
      if (!isTrans) return true;
      if (!allowTransport) return false;
      // Avoid double-charging Transport if route fee already gives effectiveTransportAnnual
      return effectiveTransportAnnual <= 0;
    })
    .map((s) => {
      const mult =
        s.frequency === FeeFrequency.MONTHLY
          ? activeMonthCount
          : s.frequency === FeeFrequency.QUARTERLY
          ? activeMonths.filter((m) => m.monthIndex % 3 === 0).length
          : s.frequency === FeeFrequency.HALF_YEARLY
          ? activeMonths.filter((m) => m.monthIndex % 6 === 0).length
          : ANNUAL_MULTIPLIER[s.frequency] ?? 1;
      return {
        feeHeadId: s.feeHeadId,
        amount: Math.round(Number(s.amount) * mult * 100) / 100,
      };
    });

  if (
    transportFeeHead &&
    effectiveTransportAnnual > 0 &&
    !items.some((i) => i.feeHeadId === transportFeeHead.id)
  ) {
    items.push({
      feeHeadId: transportFeeHead.id,
      amount: effectiveTransportAnnual,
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

  const invoice = await runTransactionWithInvoiceNumber(prisma, schoolId, (tx, invoiceNumber) =>
    tx.feeInvoice.create({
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
    })
  );

  return { created: true as const, invoice };
}

export async function createFullYearInvoicesBulk(params: {
  schoolId: string;
  academicYearId?: string;
  classLevelId?: string; // "ALL" or specific id
  includeTransport?: boolean;
  applyScholarships?: boolean;
  dueDate?: Date;
}) {
  const students = await prisma.studentProfile.findMany({
    where: {
      schoolId: params.schoolId,
      status: "ACTIVE",
      ...(params.academicYearId ? { academicYearId: params.academicYearId } : {}),
      ...(params.classLevelId && params.classLevelId !== "ALL"
        ? { section: { classLevelId: params.classLevelId } }
        : {}),
    },
    select: { id: true },
  });

  let createdCount = 0;
  let skippedCount = 0;
  let totalBilled = 0;

  for (const stu of students) {
    const res = await createFullYearInvoiceForStudent(params.schoolId, stu.id, {
      includeTransport: params.includeTransport,
      applyScholarships: params.applyScholarships,
      dueDate: params.dueDate,
    });
    if (res.created) {
      createdCount++;
      totalBilled += Number(res.invoice.totalAmount);
    } else {
      skippedCount++;
    }
  }

  return {
    createdCount,
    skippedCount,
    totalBilled: Math.round(totalBilled * 100) / 100,
  };
}

export async function generateScheduleInvoices(params: {
  schoolId: string;
  academicYearId: string;
  classLevelId?: string; // "ALL" or specific id
  studentId?: string;
  billingCycle: "MONTHLY_12" | "SEMESTER_6";
  semesterHalf?: 1 | 2;
  includeTransport?: boolean;
  applyScholarships?: boolean;
  includeAnnualOnJoinMonth?: boolean;
}) {
  const academicYear = await prisma.academicYear.findFirst({
    where: { id: params.academicYearId, schoolId: params.schoolId },
  });
  if (!academicYear) {
    throw new Error("Academic year not found.");
  }

  const allMonths = listAcademicYearMonths(academicYear.startDate, 12);
  const startKey = allMonths[0].monthKey;
  const targetMonths =
    params.billingCycle === "SEMESTER_6"
      ? allMonths.slice(params.semesterHalf === 2 ? 6 : 0, params.semesterHalf === 2 ? 12 : 6)
      : allMonths;

  const [students, structures, concessions, existingInvoices, transportFeeHead] = await Promise.all([
    prisma.studentProfile.findMany({
      where: {
        schoolId: params.schoolId,
        status: "ACTIVE",
        ...(params.studentId ? { id: params.studentId } : {}),
        ...(params.classLevelId && params.classLevelId !== "ALL"
          ? { section: { classLevelId: params.classLevelId } }
          : {}),
      },
      include: {
        section: { select: { classLevelId: true } },
        hostelAllocations: { select: { id: true }, take: 1 },
        transport: { include: { route: { select: { isActive: true, monthlyFee: true } } } },
      },
    }),
    prisma.feeStructure.findMany({
      where: { schoolId: params.schoolId, academicYearId: academicYear.id },
      include: { feeHead: true },
    }),
    params.applyScholarships !== false
      ? prisma.feeConcession.findMany({ where: { schoolId: params.schoolId } })
      : Promise.resolve([]),
    prisma.feeInvoice.findMany({
      where: {
        schoolId: params.schoolId,
        ...(params.studentId ? { studentId: params.studentId } : {}),
      },
      select: { studentId: true, title: true, dueDate: true },
    }),
    params.includeTransport !== false
      ? prisma.feeHead.upsert({
          where: { schoolId_name: { schoolId: params.schoolId, name: "Transport Fee" } },
          update: {},
          create: { schoolId: params.schoolId, name: "Transport Fee", description: "School bus route fee" },
        })
      : Promise.resolve(null),
  ]);

  const existingByStudentMonth = new Set<string>();
  for (const inv of existingInvoices) {
    const mKey = inv.dueDate.toISOString().slice(0, 7);
    existingByStudentMonth.add(`${inv.studentId}::${mKey}`);
    existingByStudentMonth.add(`${inv.studentId}::TITLE::${inv.title.toLowerCase()}`);
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const currentYear = new Date().getFullYear();

  return withInvoiceNumberRetry(({ minNextSeq, markUsedSeq }) =>
    prisma.$transaction(async (tx) => {
      let nextSeq = Math.max(await nextInvoiceSequence(tx, params.schoolId, currentYear), minNextSeq);
      let firstAllocatedSeq = 0;
      let createdCount = 0;
      let skippedPreAdmission = 0;
      let skippedExisting = 0;
      let totalBilled = 0;

      for (const stu of students) {
        const stuStructures = structures.filter((s) => s.classLevelId === stu.section.classLevelId);
        const isHostel = stu.hostelAllocations.length > 0;
        const rawJoinKey = toMonthKey(stu.admissionDate);
        const joinKey = rawJoinKey < startKey ? startKey : rawJoinKey;
        const activeMonthCount = Math.max(1, allMonths.filter((m) => m.monthKey >= joinKey).length);
        const stuConcessions = concessions.filter((c) => c.studentId === stu.id);
        const hasBusRoute = !isHostel && params.includeTransport !== false && Boolean(stu.transport?.route?.isActive);

        const transportMonthly =
          hasBusRoute && stu.transport?.route?.isActive
            ? Number(stu.transport.monthlyFee ?? stu.transport.route.monthlyFee ?? 0)
            : 0;

        for (const m of targetMonths) {
          if (m.monthKey < joinKey) {
            skippedPreAdmission++;
            continue;
          }

          const expectedTitle = `Monthly Fee — ${m.shortLabel}`;
          if (
            existingByStudentMonth.has(`${stu.id}::${m.monthKey}`) ||
            existingByStudentMonth.has(`${stu.id}::TITLE::${expectedTitle.toLowerCase()}`)
          ) {
            skippedExisting++;
            continue;
          }

          const items: Array<{ feeHeadId: string; amount: number }> = [];
          for (const fs of stuStructures) {
            const isTrans = fs.feeHead.name.toLowerCase().includes("transport");
            if (isTrans && (!hasBusRoute || transportMonthly > 0)) continue;
            if (fs.frequency === FeeFrequency.MONTHLY) {
              items.push({ feeHeadId: fs.feeHeadId, amount: Number(fs.amount) });
            } else if (fs.frequency === FeeFrequency.QUARTERLY && m.monthIndex % 3 === 0) {
              items.push({ feeHeadId: fs.feeHeadId, amount: Number(fs.amount) });
            } else if (fs.frequency === FeeFrequency.HALF_YEARLY && m.monthIndex % 6 === 0) {
              items.push({ feeHeadId: fs.feeHeadId, amount: Number(fs.amount) });
            } else if (
              params.includeAnnualOnJoinMonth &&
              (fs.frequency === FeeFrequency.ANNUAL || fs.frequency === FeeFrequency.ONE_TIME) &&
              m.monthKey === joinKey
            ) {
              items.push({ feeHeadId: fs.feeHeadId, amount: Number(fs.amount) });
            }
          }

          if (
            transportFeeHead &&
            transportMonthly > 0 &&
            !items.some((i) => i.feeHeadId === transportFeeHead.id)
          ) {
            items.push({ feeHeadId: transportFeeHead.id, amount: transportMonthly });
          }

          const baseAmount = Math.round(items.reduce((s, i) => s + i.amount, 0) * 100) / 100;
          if (baseAmount <= 0 || items.length === 0) continue;

          let discountAmount = 0;
          for (const c of stuConcessions) {
            if (c.discountType === "PERCENTAGE") {
              discountAmount += (baseAmount * Math.min(100, Math.max(0, c.discountValue))) / 100;
            } else {
              discountAmount += Math.max(0, c.discountValue) / activeMonthCount;
            }
          }
          discountAmount = Math.min(baseAmount, Math.round(discountAmount * 100) / 100);
          const totalAmount = Math.max(0, Math.round((baseAmount - discountAmount) * 100) / 100);

          if (firstAllocatedSeq === 0) {
            firstAllocatedSeq = nextSeq;
            markUsedSeq(firstAllocatedSeq);
          }
          const invoiceNumber = formatInvoiceNumber(nextSeq++, currentYear, "INV");
          const status =
            totalAmount === 0
              ? InvoiceStatus.PAID
              : m.defaultDueDate < todayStr
              ? InvoiceStatus.OVERDUE
              : InvoiceStatus.PENDING;

          await tx.feeInvoice.create({
            data: {
              schoolId: params.schoolId,
              academicYearId: academicYear.id,
              studentId: stu.id,
              invoiceNumber,
              title: expectedTitle,
              dueDate: new Date(m.defaultDueDate),
              baseAmount,
              discountAmount,
              totalAmount,
              status,
              paidAmount: 0,
              items: {
                create: items.map((it) => ({
                  schoolId: params.schoolId,
                  feeHeadId: it.feeHeadId,
                  amount: it.amount,
                })),
              },
            },
          });

          createdCount++;
          totalBilled += totalAmount;
        }
      }

      return { createdCount, skippedPreAdmission, skippedExisting, totalBilled };
    })
  );
}

export async function ensureMonthInvoiceForStudent(params: {
  schoolId: string;
  studentId: string;
  monthKey: string; // YYYY-MM
}) {
  const student = await prisma.studentProfile.findFirst({
    where: { id: params.studentId, schoolId: params.schoolId },
    include: {
      academicYear: true,
      section: { include: { classLevel: true } },
      hostelAllocations: { select: { id: true }, take: 1 },
      transport: { include: { route: { select: { isActive: true, monthlyFee: true } } } },
    },
  });
  if (!student) throw new Error("Student not found.");

  const allMonths = listAcademicYearMonths(student.academicYear.startDate, 12);
  const startKey = allMonths[0].monthKey;
  const rawJoinKey = toMonthKey(student.admissionDate);
  const joinKey = rawJoinKey < startKey ? startKey : rawJoinKey;

  const targetSlot = allMonths.find((m) => m.monthKey === params.monthKey);
  if (!targetSlot) {
    throw new Error("Selected month is outside this academic session.");
  }
  if (targetSlot.monthKey < joinKey) {
    throw new Error("Cannot generate fee for a month before student's joining date.");
  }

  const expectedTitle = `Monthly Fee — ${targetSlot.shortLabel}`;
  const monthStart = new Date(`${targetSlot.monthKey}-01T00:00:00.000Z`);
  const nextMonth = new Date(Date.UTC(targetSlot.year, targetSlot.month0 + 1, 1));

  const existing = await prisma.feeInvoice.findFirst({
    where: {
      schoolId: params.schoolId,
      studentId: student.id,
      OR: [
        { title: expectedTitle },
        { dueDate: { gte: monthStart, lt: nextMonth } },
      ],
    },
    include: {
      student: { include: { section: { include: { classLevel: true } } } },
      items: { include: { feeHead: true } },
      payments: { where: { status: "SUCCESS" }, orderBy: { paidAt: "desc" } },
    },
  });
  if (existing) {
    return { created: false as const, invoice: existing };
  }

  const [structures, concessions, transportFeeHead] = await Promise.all([
    prisma.feeStructure.findMany({
      where: {
        schoolId: params.schoolId,
        academicYearId: student.academicYearId,
        classLevelId: student.section.classLevelId,
      },
      include: { feeHead: true },
    }),
    prisma.feeConcession.findMany({ where: { schoolId: params.schoolId, studentId: student.id } }),
    prisma.feeHead.upsert({
      where: { schoolId_name: { schoolId: params.schoolId, name: "Transport Fee" } },
      update: {},
      create: { schoolId: params.schoolId, name: "Transport Fee", description: "School bus route fee" },
    }),
  ]);

  const isHostel = student.hostelAllocations.length > 0;
  const hasBusRoute = !isHostel && Boolean(student.transport?.route?.isActive);
  const activeMonthCount = Math.max(1, allMonths.filter((m) => m.monthKey >= joinKey).length);
  const transportMonthly =
    hasBusRoute && student.transport?.route?.isActive
      ? Number(student.transport.monthlyFee ?? student.transport.route.monthlyFee ?? 0)
      : 0;

  const items: Array<{ feeHeadId: string; amount: number }> = [];
  for (const fs of structures) {
    const isTrans = fs.feeHead.name.toLowerCase().includes("transport");
    if (isTrans && (!hasBusRoute || transportMonthly > 0)) continue;
    if (fs.frequency === FeeFrequency.MONTHLY) {
      items.push({ feeHeadId: fs.feeHeadId, amount: Number(fs.amount) });
    } else if (fs.frequency === FeeFrequency.QUARTERLY && targetSlot.monthIndex % 3 === 0) {
      items.push({ feeHeadId: fs.feeHeadId, amount: Number(fs.amount) });
    } else if (fs.frequency === FeeFrequency.HALF_YEARLY && targetSlot.monthIndex % 6 === 0) {
      items.push({ feeHeadId: fs.feeHeadId, amount: Number(fs.amount) });
    } else if (
      (fs.frequency === FeeFrequency.ANNUAL || fs.frequency === FeeFrequency.ONE_TIME) &&
      targetSlot.monthKey === joinKey
    ) {
      items.push({ feeHeadId: fs.feeHeadId, amount: Number(fs.amount) });
    }
  }

  if (transportMonthly > 0 && !items.some((i) => i.feeHeadId === transportFeeHead.id)) {
    items.push({ feeHeadId: transportFeeHead.id, amount: transportMonthly });
  }

  const baseAmount = Math.round(items.reduce((s, i) => s + i.amount, 0) * 100) / 100;
  if (baseAmount <= 0 || items.length === 0) {
    throw new Error(`No monthly fee structures configured yet for ${student.section.classLevel.name}.`);
  }

  let discountAmount = 0;
  for (const c of concessions) {
    if (c.discountType === "PERCENTAGE") {
      discountAmount += (baseAmount * Math.min(100, Math.max(0, c.discountValue))) / 100;
    } else {
      discountAmount += Math.max(0, c.discountValue) / activeMonthCount;
    }
  }
  discountAmount = Math.min(baseAmount, Math.round(discountAmount * 100) / 100);
  const totalAmount = Math.max(0, Math.round((baseAmount - discountAmount) * 100) / 100);

  const todayStr = new Date().toISOString().slice(0, 10);
  const status =
    totalAmount === 0
      ? InvoiceStatus.PAID
      : targetSlot.defaultDueDate < todayStr
      ? InvoiceStatus.OVERDUE
      : InvoiceStatus.PENDING;

  const created = await runTransactionWithInvoiceNumber(prisma, params.schoolId, (tx, invoiceNumber) =>
    tx.feeInvoice.create({
      data: {
        schoolId: params.schoolId,
        academicYearId: student.academicYearId,
        studentId: student.id,
        invoiceNumber,
        title: expectedTitle,
        dueDate: new Date(targetSlot.defaultDueDate),
        baseAmount,
        discountAmount,
        totalAmount,
        status,
        paidAmount: 0,
        items: {
          create: items.map((it) => ({
            schoolId: params.schoolId,
            feeHeadId: it.feeHeadId,
            amount: it.amount,
          })),
        },
      },
      include: {
        student: { include: { section: { include: { classLevel: true } } } },
        items: { include: { feeHead: true } },
        payments: { where: { status: "SUCCESS" }, orderBy: { paidAt: "desc" } },
      },
    })
  );

  return { created: true as const, invoice: created };
}

export interface BulkClassInvoicesParams {
  schoolId: string;
  actorUserId: string;
  academicYearId: string;
  classLevelId: string;
  title: string;
  dueDate: string;
  feeHeadIds?: string[];
  includeTransport?: boolean;
  transportFeeAmount?: number;
  applyScholarships?: boolean;
}

export async function generateClassInvoicesCore(params: BulkClassInvoicesParams) {
  const {
    schoolId,
    actorUserId,
    academicYearId,
    classLevelId,
    title,
    dueDate,
    feeHeadIds,
    includeTransport = true,
    transportFeeAmount = 0,
    applyScholarships = true,
  } = params;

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
    applyScholarships ? prisma.feeConcession.findMany({ where: { schoolId } }) : Promise.resolve([]),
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
    return { empty: true as const, createdCount: 0, skippedCount: 0, totalBilled: 0 };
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

  const parsedDueDate = new Date(dueDate);
  let skippedCount = 0;
  let totalBilled = 0;

  const prepared: Array<{
    academicYearId: string;
    studentId: string;
    baseAmount: number;
    discountAmount: number;
    totalAmount: number;
    items: Array<{ feeHeadId: string; amount: number }>;
  }> = [];

  for (const stu of students) {
    if (existingStudentSet.has(stu.id) || toMonthKey(parsedDueDate) < toMonthKey(stu.admissionDate)) {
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
      items.push({ feeHeadId: transportFeeHead.id, amount: studentTransportAmt });
    }

    const baseAmount = items.reduce((sum, item) => sum + item.amount, 0);
    if (baseAmount <= 0 || items.length === 0) {
      skippedCount++;
      continue;
    }

    let discountAmount = 0;
    if (applyScholarships) {
      for (const con of concessionsByStudent.get(stu.id) ?? []) {
        if (con.discountType === "PERCENTAGE") {
          discountAmount += (baseAmount * Math.min(100, Math.max(0, con.discountValue))) / 100;
        } else {
          discountAmount += Math.max(0, con.discountValue);
        }
      }
      discountAmount = Math.min(baseAmount, Math.round(discountAmount * 100) / 100);
    }

    const totalAmount = Math.max(0, Math.round((baseAmount - discountAmount) * 100) / 100);
    prepared.push({
      academicYearId: stu.academicYearId,
      studentId: stu.id,
      baseAmount,
      discountAmount,
      totalAmount,
      items,
    });
    totalBilled += totalAmount;
  }

  // Batched parallel chunks inside transaction with P2002 retry on unique invoiceNumber
  const CHUNK_SIZE = 25;
  const currentYear = new Date().getFullYear();
  await withInvoiceNumberRetry(({ minNextSeq, markUsedSeq }) =>
    prisma.$transaction(async (tx) => {
      if (prepared.length === 0) return;
      const baseSeq = Math.max(await nextInvoiceSequence(tx, schoolId, currentYear), minNextSeq);
      markUsedSeq(baseSeq);
      const withNumbers = prepared.map((inv, idx) => ({
        ...inv,
        invoiceNumber: formatInvoiceNumber(baseSeq + idx, currentYear, "INV"),
      }));

      for (let i = 0; i < withNumbers.length; i += CHUNK_SIZE) {
        const slice = withNumbers.slice(i, i + CHUNK_SIZE);
        await Promise.all(
          slice.map((inv) =>
            tx.feeInvoice.create({
              data: {
                schoolId,
                academicYearId: inv.academicYearId,
                studentId: inv.studentId,
                invoiceNumber: inv.invoiceNumber,
                title,
                dueDate: parsedDueDate,
                baseAmount: inv.baseAmount,
                discountAmount: inv.discountAmount,
                totalAmount: inv.totalAmount,
                status: inv.totalAmount === 0 ? InvoiceStatus.PAID : InvoiceStatus.PENDING,
                paidAmount: 0,
                items: {
                  create: inv.items.map((item) => ({
                    schoolId,
                    feeHeadId: item.feeHeadId,
                    amount: item.amount,
                  })),
                },
              },
            })
          )
        );
      }
    })
  );

  await recordAuditLog({
    schoolId,
    userId: actorUserId,
    action: "CREATE",
    entityType: "BULK_CLASS_INVOICES",
    entityId: classLevelId,
    newData: { title, createdCount: prepared.length, skippedCount, totalBilled },
  });

  return {
    empty: false as const,
    createdCount: prepared.length,
    skippedCount,
    totalBilled: Math.round(totalBilled * 100) / 100,
  };
}
