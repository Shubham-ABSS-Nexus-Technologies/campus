import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentHostelClient } from "@/components/student/StudentHostelClient";

export default async function StudentHostelPage() {
  const { schoolId, student, flags } = await getStudentContext();
  if (!flags.hasHostel) {
    redirect("/student");
  }

  const gatePasses = student
    ? await prisma.gatePass.findMany({
        where: { schoolId, studentId: student.id },
        orderBy: { createdAt: "desc" },
        take: 15,
      })
    : [];

  const alloc = student?.hostelAllocations?.[0];

  return (
    <StudentHostelClient
      roomInfo={{
        hostelName: alloc?.room.blockName ?? "Aryabhatta Hostel (Block B)",
        roomNo: alloc?.room.roomNumber ?? "B-204",
        bedNo: alloc?.bedNumber ?? "Bed 2",
        messPlan: "Standard Veg + Egg Mess Plan",
      }}
      passes={gatePasses.map((g) => ({
        id: g.id,
        reason: g.purpose,
        status: g.status,
        outTime: new Date(g.validUntil).toLocaleDateString("en-IN"),
        qrToken: g.passCode,
      }))}
    />
  );
}
