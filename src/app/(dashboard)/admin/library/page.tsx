import { redirect } from "next/navigation";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AdminLibraryClient } from "@/components/modules/AdminLibraryClient";
import { BulkExcelImport } from "@/components/school/BulkExcelImport";

export default async function AdminLibraryPage() {
  const session = await getSession();
  if (!session || !hasActivePermission(session, "library.manage")) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [books, users, issues] = await Promise.all([
    prisma.libraryBook.findMany({ where: { schoolId }, orderBy: { title: "asc" } }),
    prisma.user.findMany({
      where: { schoolId, isActive: true },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
    prisma.libraryIssue.findMany({
      where: { schoolId },
      include: { book: true, borrower: { select: { name: true, role: true } } },
      orderBy: { issuedAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Library Inventory &amp; Circulation</h1>
          <p className="text-sm text-slate-500">
            Manage catalog titles, issue/renew/return circulation, and overdue fine ledger (₹10/day).
          </p>
        </div>
        <BulkExcelImport type="library" />
      </div>
      <AdminLibraryClient
        books={books.map((b) => ({
          id: b.id,
          isbn: b.isbn,
          title: b.title,
          author: b.author,
          category: b.category,
          totalCopies: b.totalCopies,
          availableCopies: b.availableCopies,
        }))}
        borrowers={users}
        issues={issues.map((i) => ({
          id: i.id,
          bookId: i.bookId,
          bookTitle: i.book.title,
          bookIsbn: i.book.isbn,
          borrowerName: i.borrower.name,
          borrowerRole: i.borrower.role,
          issuedAt: i.issuedAt.toISOString().slice(0, 10),
          dueDate: i.dueDate.toISOString().slice(0, 10),
          returnedAt: i.returnedAt ? i.returnedAt.toISOString().slice(0, 10) : null,
          fineAmount: Number(i.fineAmount),
          status: i.status,
        }))}
      />
    </div>
  );
}
