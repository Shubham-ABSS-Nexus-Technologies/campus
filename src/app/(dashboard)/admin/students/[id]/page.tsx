import { notFound, redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId } from "@/lib/prisma";
import { getStudent360Data } from "@/lib/student-360";
import { Student360Client } from "@/components/student/Student360Client";

export default async function AdminStudent360Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session || (session.role !== Role.SCHOOL_ADMIN && session.role !== Role.ACCOUNTANT)) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);
  const { id } = await params;

  const data = await getStudent360Data(schoolId, id, session.role);
  if (!data) {
    notFound();
  }

  const { student, hostelAllocations } = {
    student: data.student,
    hostelAllocations: data.student.hostelAllocations,
  };
  const alloc = hostelAllocations[0];

  return (
    <Student360Client
      canViewFees={data.canViewFees}
      isCollege={data.isCollege}
      schoolName={data.schoolName}
      student={{
        id: student.id,
        name: `${student.firstName} ${student.lastName}`,
        admissionNumber: student.admissionNumber,
        rollNumber: student.rollNumber,
        classLabel: `${student.section.classLevel.name} - ${student.section.name}`,
        academicYear: student.section.academicYear.name,
        status: student.status,
        gender: student.gender,
        dob: student.dob.toISOString(),
        bloodGroup: student.bloodGroup,
        photoUrl: student.photoUrl,
        address: student.address,
        email: student.user.email,
        phone: student.user.phone,
        parents: student.parents.map((p) => ({
          relationship: p.relationship,
          name: p.parent.user.name,
          email: p.parent.user.email,
          phone: p.parent.user.phone,
        })),
        transport: student.transport
          ? {
              routeName: student.transport.route.routeName,
              vehicleNumber: student.transport.route.vehicleNumber,
              driverName: student.transport.route.driverName,
              driverPhone: student.transport.route.driverPhone,
              stopName: student.transport.stopName,
              pickupTime: student.transport.pickupTime,
            }
          : null,
        hostel: alloc
          ? {
              blockName: alloc.room.blockName,
              roomNumber: alloc.room.roomNumber,
              bedNumber: alloc.bedNumber,
              outpassStatus: alloc.outpassStatus,
            }
          : null,
      }}
      attendance={data.attendance.map((a) => ({
        id: a.id,
        date: a.date.toISOString(),
        status: a.status,
        remarks: a.remarks,
      }))}
      leaves={data.leaves.map((l) => ({
        id: l.id,
        fromDate: l.fromDate.toISOString(),
        toDate: l.toDate.toISOString(),
        reason: l.reason,
        status: l.status,
      }))}
      marks={data.marks.map((m) => ({
        id: m.id,
        termName: m.examSchedule.examTerm.name,
        subjectName: m.examSchedule.subject.name,
        marksObtained: Number(m.totalMarks ?? 0),
        maxMarks: m.examSchedule.maxMarks,
        grade: m.grade,
      }))}
      invoices={data.invoices.map((i) => ({
        id: i.id,
        invoiceNumber: i.invoiceNumber,
        title: i.title,
        totalAmount: Number(i.totalAmount),
        paidAmount: Number(i.paidAmount),
        status: i.status,
        dueDate: i.dueDate.toISOString(),
      }))}
      payments={data.payments.map((p) => ({
        id: p.id,
        receiptNumber: p.receiptNumber,
        amount: Number(p.amount),
        method: p.paymentMethod,
        paidAt: p.paidAt.toISOString(),
        invoiceTitle: p.invoice.title || p.invoice.invoiceNumber,
      }))}
      gatePasses={data.gatePasses.map((g) => ({
        id: g.id,
        passCode: g.passCode,
        purpose: g.purpose,
        status: g.status,
        validUntil: g.validUntil.toISOString(),
      }))}
      libraryIssues={data.libraryIssues.map((b) => ({
        id: b.id,
        title: b.book.title,
        isbn: b.book.isbn,
        dueDate: b.dueDate.toISOString(),
        status: b.status,
        fineAmount: Number(b.fineAmount),
      }))}
    />
  );
}
