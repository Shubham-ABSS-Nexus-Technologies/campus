import { NextRequest, NextResponse } from "next/server";
import { LibraryIssueStatus } from "@prisma/client";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "library.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body.action === "ADD_BOOK") {
      const copies = Number(body.totalCopies) || 1;
      const book = await prisma.libraryBook.create({
        data: {
          schoolId,
          isbn: body.isbn,
          title: body.title,
          author: body.author,
          category: body.category ?? "General",
          totalCopies: copies,
          availableCopies: copies,
        },
      });
      return NextResponse.json({ book }, { status: 201 });
    }

    if (body.action === "ISSUE_BOOK") {
      const book = await prisma.libraryBook.findFirst({
        where: { id: body.bookId, schoolId },
      });
      if (!book || book.availableCopies < 1) {
        return NextResponse.json({ error: "No copies available" }, { status: 400 });
      }
      const dueDate = new Date(Date.now() + 14 * 86400000);
      const issue = await prisma.$transaction(async (tx) => {
        await tx.libraryBook.update({
          where: { id: book.id },
          data: { availableCopies: { decrement: 1 } },
        });
        return tx.libraryIssue.create({
          data: {
            schoolId,
            bookId: book.id,
            borrowerUserId: body.borrowerUserId,
            dueDate,
          },
        });
      });
      return NextResponse.json({ issue }, { status: 201 });
    }

    if (body.action === "RETURN_BOOK") {
      const issue = await prisma.libraryIssue.findFirst({
        where: { id: body.issueId, schoolId, status: LibraryIssueStatus.ISSUED },
      });
      if (!issue) return NextResponse.json({ error: "Issue record not found" }, { status: 404 });

      const now = new Date();
      const overdueDays = Math.max(
        0,
        Math.floor((now.getTime() - new Date(issue.dueDate).getTime()) / 86400000)
      );
      const fineAmount = overdueDays * 10; // ₹10 per overdue day

      await prisma.$transaction([
        prisma.libraryIssue.update({
          where: { id: issue.id },
          data: { status: LibraryIssueStatus.RETURNED, returnedAt: now, fineAmount },
        }),
        prisma.libraryBook.update({
          where: { id: issue.bookId },
          data: { availableCopies: { increment: 1 } },
        }),
      ]);

      return NextResponse.json({ ok: true, fineAmount });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Library operation failed" }, { status: 400 });
  }
}
