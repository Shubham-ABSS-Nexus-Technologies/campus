import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentCareerClient } from "@/components/student/StudentCareerClient";

export default async function StudentCareerPage() {
  const { schoolId, student, flags } = await getStudentContext();
  if (!flags.hasCourseRegistration && !flags.hasPlacements) {
    redirect("/student");
  }

  const [electives, drives] = await Promise.all([
    flags.hasCourseRegistration
      ? prisma.electiveCourse.findMany({
          where: { schoolId, isActive: true },
          include: {
            _count: { select: { enrollments: true } },
            enrollments: student ? { where: { studentId: student.id } } : false,
          },
          orderBy: { code: "asc" },
        })
      : [],
    flags.hasPlacements
      ? prisma.placementDrive.findMany({
          where: { schoolId, isActive: true },
          include: {
            applications: student ? { where: { studentId: student.id } } : false,
          },
          orderBy: { deadline: "asc" },
        })
      : [],
  ]);

  return (
    <StudentCareerClient
      hasCourseRegistration={flags.hasCourseRegistration}
      hasPlacements={flags.hasPlacements}
      initialElectives={electives.map((c) => ({
        id: c.id,
        code: c.code,
        title: c.title,
        credits: c.credits,
        facultyName: c.facultyName,
        seatLimit: c.seatLimit,
        enrolledCount: c._count.enrollments,
        enrolled: Array.isArray(c.enrollments) && c.enrollments.length > 0,
      }))}
      initialDrives={drives.map((d) => ({
        id: d.id,
        companyName: d.companyName,
        roleTitle: d.roleTitle,
        packageText: d.packageText,
        eligibility: d.eligibility,
        deadline: d.deadline.toISOString(),
        appliedStatus: Array.isArray(d.applications) && d.applications[0] ? d.applications[0].status : null,
      }))}
    />
  );
}
