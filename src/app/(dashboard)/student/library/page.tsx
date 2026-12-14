import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentLibraryClient } from "@/components/student/StudentLibraryClient";

export default async function StudentLibraryPage() {
  const { session, schoolId, flags } = await getStudentContext();
  if (!flags.hasLibrary) {
    redirect("/student");
  }

  const [issues, catalog] = await Promise.all([
    prisma.libraryIssue.findMany({
      where: { schoolId, borrowerUserId: session.userId },
      include: { book: true },
      orderBy: { issuedAt: "desc" },
    }),
    prisma.libraryBook.findMany({
      where: { schoolId },
      orderBy: { title: "asc" },
      take: 100,
    }),
  ]);

  return (
    <StudentLibraryClient
      issues={issues.map((i) => ({
        id: i.id,
        title: i.book.title,
        author: i.book.author,
        isbn: i.book.isbn,
        issuedAt: i.issuedAt.toISOString(),
        dueDate: i.dueDate.toISOString(),
        returnedAt: i.returnedAt ? i.returnedAt.toISOString() : null,
        fineAmount: Number(i.fineAmount),
        status: i.status,
      }))}
      catalog={catalog.map((b) => ({
        id: b.id,
        isbn: b.isbn,
        title: b.title,
        author: b.author,
        category: b.category,
        totalCopies: b.totalCopies,
        availableCopies: b.availableCopies,
      }))}
    />
  );
}
