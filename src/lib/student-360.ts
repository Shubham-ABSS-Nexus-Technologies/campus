import { Role } from "@prisma/client";
import { prisma } from "./prisma";

export async function getStudent360Data(
  schoolId: string,
  studentId: string,
  viewerRole: Role
) {
  const canViewFees = viewerRole === Role.SCHOOL_ADMIN || viewerRole === Role.ACCOUNTANT;

  const [school, student] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: { name: true, institutionType: true },
    }),
    prisma.studentProfile.findFirst({
      where: { id: studentId, schoolId },
      include: {
        user: { select: { id: true, email: true, phone: true } },
        section: { include: { classLevel: true, academicYear: true } },
        parents: {
          include: {
            parent: {
              include: { user: { select: { name: true, email: true, phone: true } } },
            },
          },
        },
        transport: { include: { route: true } },
        hostelAllocations: { include: { room: true }, take: 1 },
      },
    }),
  ]);

  if (!student) return null;

  const [attendance, leaves, marks, gatePasses, libraryIssues, invoices, payments] =
    await Promise.all([
      prisma.attendanceRecord.findMany({
        where: { schoolId, studentId: student.id },
        orderBy: { date: "desc" },
        take: 45,
      }),
      prisma.leaveApplication.findMany({
        where: { schoolId, studentId: student.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.examMark.findMany({
        where: { schoolId, studentId: student.id },
        include: { examSchedule: { include: { examTerm: true, subject: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.gatePass.findMany({
        where: { schoolId, studentId: student.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.libraryIssue.findMany({
        where: { schoolId, borrowerUserId: student.userId },
        include: { book: true },
        orderBy: { issuedAt: "desc" },
        take: 15,
      }),
      canViewFees
        ? prisma.feeInvoice.findMany({
            where: { schoolId, studentId: student.id },
            orderBy: { dueDate: "desc" },
          })
        : Promise.resolve([]),
      canViewFees
        ? prisma.feePayment.findMany({
            where: { schoolId, studentId: student.id, status: "SUCCESS" },
            include: { invoice: { select: { invoiceNumber: true, title: true } } },
            orderBy: { paidAt: "desc" },
          })
        : Promise.resolve([]),
    ]);

  return {
    canViewFees,
    isCollege: school?.institutionType === "COLLEGE",
    schoolName: school?.name ?? "CampusCore",
    student,
    attendance,
    leaves,
    marks,
    gatePasses,
    libraryIssues,
    invoices,
    payments,
  };
}
