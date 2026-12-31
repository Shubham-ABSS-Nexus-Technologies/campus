import { NextRequest, NextResponse } from "next/server";
import { LibraryIssueStatus } from "@prisma/client";
import { z } from "zod";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const returnBookSchema = z
  .object({
    action: z.literal("RETURN_BOOK"),
    issueId: z.string().trim().min(1),
    waiveFine: z.boolean().optional().default(false),
    reason: z.string().trim().max(300).optional(),
  })
  .refine(
    (d) => !d.waiveFine || (typeof d.reason === "string" && d.reason.length >= 5),
    {
      message: "Reason (5-300 characters) is required when waiving a library fine.",
      path: ["reason"],
    }
  );

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "library.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "LIBRARY");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const body = await req.json();

    if (body.action === "ADD_BOOK") {
      const isbn = String(body.isbn ?? "").trim();
      const title = String(body.title ?? "").trim();
      const author = String(body.author ?? "").trim();
      if (!isbn || !title || !author) {
        return NextResponse.json({ error: "ISBN, Title, and Author are required." }, { status: 400 });
      }
      const existing = await prisma.libraryBook.findUnique({
        where: { schoolId_isbn: { schoolId, isbn } },
      });
      if (existing) {
        return NextResponse.json({ error: `Book with ISBN ${isbn} already exists in catalog.` }, { status: 409 });
      }

      const copies = Math.max(1, Number(body.totalCopies) || 1);
      const book = await prisma.libraryBook.create({
        data: {
          schoolId,
          isbn,
          title,
          author,
          category: String(body.category ?? "General").trim() || "General",
          totalCopies: copies,
          availableCopies: copies,
        },
      });
      return NextResponse.json({ book }, { status: 201 });
    }

    if (body.action === "ISSUE_BOOK") {
      const book = await prisma.libraryBook.findFirst({
        where: { id: String(body.bookId ?? ""), schoolId },
      });
      if (!book || book.availableCopies < 1) {
        return NextResponse.json({ error: "No copies available for this book." }, { status: 400 });
      }
      const borrowerUserId = String(body.borrowerUserId ?? "");
      if (!borrowerUserId) {
        return NextResponse.json({ error: "Borrower is required." }, { status: 400 });
      }

      const alreadyIssued = await prisma.libraryIssue.findFirst({
        where: {
          schoolId,
          bookId: book.id,
          borrowerUserId,
          status: LibraryIssueStatus.ISSUED,
        },
      });
      if (alreadyIssued) {
        return NextResponse.json(
          { error: "This borrower already has an active copy of this book issued." },
          { status: 400 }
        );
      }

      const loanDays = Math.min(60, Math.max(1, Number(body.loanDays) || 14));
      const dueDate = new Date(Date.now() + loanDays * 86400000);
      const issue = await prisma.$transaction(async (tx) => {
        await tx.libraryBook.update({
          where: { id: book.id },
          data: { availableCopies: { decrement: 1 } },
        });
        return tx.libraryIssue.create({
          data: {
            schoolId,
            bookId: book.id,
            borrowerUserId,
            dueDate,
          },
          include: { book: true, borrower: { select: { name: true, role: true } } },
        });
      });
      return NextResponse.json({ issue }, { status: 201 });
    }

    if (body.action === "RETURN_BOOK") {
      const parsed = returnBookSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid return request." },
          { status: 400 }
        );
      }

      const issue = await prisma.libraryIssue.findFirst({
        where: { id: parsed.data.issueId, schoolId, status: LibraryIssueStatus.ISSUED },
      });
      if (!issue) return NextResponse.json({ error: "Active issue record not found" }, { status: 404 });

      const now = new Date();
      const overdueDays = Math.max(
        0,
        Math.floor((now.getTime() - new Date(issue.dueDate).getTime()) / 86400000)
      );
      const originalFineAmount = overdueDays * 10;
      const fineAmount = parsed.data.waiveFine ? 0 : originalFineAmount;

      await prisma.$transaction(async (tx) => {
        await tx.libraryIssue.update({
          where: { id: issue.id },
          data: { status: LibraryIssueStatus.RETURNED, returnedAt: now, fineAmount },
        });
        await tx.libraryBook.update({
          where: { id: issue.bookId },
          data: { availableCopies: { increment: 1 } },
        });
        if (parsed.data.waiveFine) {
          await recordAuditLog({
            tx,
            schoolId,
            userId: session.userId,
            action: "UPDATE",
            entityType: "FINE_WAIVED",
            entityId: issue.id,
            previousData: { computedFineAmount: originalFineAmount },
            newData: {
              waived: true,
              finalFineAmount: 0,
              actorUserId: session.userId,
            },
            reason: parsed.data.reason,
          });
        }
      });

      return NextResponse.json({ ok: true, fineAmount, returnedAt: now.toISOString() });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Library operation failed" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "library.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "LIBRARY");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const body = await req.json();

    if (body.action === "RENEW_ISSUE") {
      const issue = await prisma.libraryIssue.findFirst({
        where: { id: String(body.issueId ?? ""), schoolId, status: LibraryIssueStatus.ISSUED },
      });
      if (!issue) return NextResponse.json({ error: "Active issue not found" }, { status: 404 });
      const extraDays = Math.min(30, Math.max(1, Number(body.extraDays) || 7));
      const baseTime = Math.max(Date.now(), new Date(issue.dueDate).getTime());
      const nextDueDate = new Date(baseTime + extraDays * 86400000);
      const updated = await prisma.libraryIssue.update({
        where: { id: issue.id },
        data: { dueDate: nextDueDate },
      });
      return NextResponse.json({ ok: true, dueDate: updated.dueDate.toISOString().slice(0, 10) });
    }

    if (body.action === "EDIT_BOOK") {
      const book = await prisma.libraryBook.findFirst({
        where: { id: String(body.id ?? ""), schoolId },
      });
      if (!book) return NextResponse.json({ error: "Book not found" }, { status: 404 });

      const activeIssued = book.totalCopies - book.availableCopies;
      const requestedTotal = Math.max(1, Number(body.totalCopies) || book.totalCopies);
      if (requestedTotal < activeIssued) {
        return NextResponse.json(
          { error: `Cannot set total copies below currently issued count (${activeIssued}).` },
          { status: 400 }
        );
      }

      const updated = await prisma.libraryBook.update({
        where: { id: book.id },
        data: {
          title: String(body.title ?? book.title).trim(),
          author: String(body.author ?? book.author).trim(),
          isbn: String(body.isbn ?? book.isbn).trim(),
          category: String(body.category ?? book.category).trim() || "General",
          totalCopies: requestedTotal,
          availableCopies: requestedTotal - activeIssued,
        },
      });
      return NextResponse.json({ book: updated });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to update library record" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "library.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) return NextResponse.json({ error: "Missing book id" }, { status: 400 });

    const activeCount = await prisma.libraryIssue.count({
      where: { schoolId, bookId: id, status: LibraryIssueStatus.ISSUED },
    });
    if (activeCount > 0) {
      return NextResponse.json(
        { error: `Return ${activeCount} issued copy/copies before deleting this book.` },
        { status: 400 }
      );
    }

    await prisma.libraryBook.deleteMany({ where: { id, schoolId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete book" }, { status: 400 });
  }
}
