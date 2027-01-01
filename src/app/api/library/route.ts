import { NextRequest, NextResponse } from "next/server";
import { LibraryIssueStatus } from "@prisma/client";
import { z } from "zod";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { cuidOrIdSchema, formatValidationError, shortTextSchema } from "@/lib/validation";

const addBookSchema = z.object({
  action: z.literal("ADD_BOOK"),
  isbn: z.string().trim().min(1).max(40),
  title: shortTextSchema,
  author: shortTextSchema,
  category: z.string().trim().min(1).max(100).optional(),
  totalCopies: z.coerce.number().int().min(1).max(10000).optional().default(1),
});

const issueBookSchema = z.object({
  action: z.literal("ISSUE_BOOK"),
  bookId: cuidOrIdSchema,
  borrowerUserId: cuidOrIdSchema,
  loanDays: z.coerce.number().int().min(1).max(60).optional().default(14),
});

const renewIssueSchema = z.object({
  action: z.literal("RENEW_ISSUE"),
  issueId: cuidOrIdSchema,
  extraDays: z.coerce.number().int().min(1).max(30).optional().default(7),
});

const editBookSchema = z.object({
  action: z.literal("EDIT_BOOK"),
  id: cuidOrIdSchema,
  title: z.string().trim().min(1).max(200).optional(),
  author: z.string().trim().min(1).max(200).optional(),
  isbn: z.string().trim().min(1).max(40).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  totalCopies: z.coerce.number().int().min(1).max(10000).optional(),
});

const returnBookSchema = z
  .object({
    action: z.literal("RETURN_BOOK"),
    issueId: cuidOrIdSchema,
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
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    if (body.action === "ADD_BOOK") {
      const parsed = addBookSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: formatValidationError(parsed.error) },
          { status: 400 }
        );
      }
      const { isbn, title, author, category, totalCopies: copies } = parsed.data;
      const existing = await prisma.libraryBook.findUnique({
        where: { schoolId_isbn: { schoolId, isbn } },
      });
      if (existing) {
        return NextResponse.json({ error: `Book with ISBN ${isbn} already exists in catalog.` }, { status: 409 });
      }

      const book = await prisma.libraryBook.create({
        data: {
          schoolId,
          isbn,
          title,
          author,
          category: category || "General",
          totalCopies: copies,
          availableCopies: copies,
        },
      });
      return NextResponse.json({ book }, { status: 201 });
    }

    if (body.action === "ISSUE_BOOK") {
      const parsed = issueBookSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: formatValidationError(parsed.error) },
          { status: 400 }
        );
      }
      const book = await prisma.libraryBook.findFirst({
        where: { id: parsed.data.bookId, schoolId },
      });
      if (!book || book.availableCopies < 1) {
        return NextResponse.json({ error: "No copies available for this book." }, { status: 400 });
      }
      const borrowerUserId = parsed.data.borrowerUserId;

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

      const loanDays = parsed.data.loanDays;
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
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    if (body.action === "RENEW_ISSUE") {
      const parsed = renewIssueSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: formatValidationError(parsed.error) },
          { status: 400 }
        );
      }
      const issue = await prisma.libraryIssue.findFirst({
        where: { id: parsed.data.issueId, schoolId, status: LibraryIssueStatus.ISSUED },
      });
      if (!issue) return NextResponse.json({ error: "Active issue not found" }, { status: 404 });
      const extraDays = parsed.data.extraDays;
      const baseTime = Math.max(Date.now(), new Date(issue.dueDate).getTime());
      const nextDueDate = new Date(baseTime + extraDays * 86400000);
      const updated = await prisma.libraryIssue.update({
        where: { id: issue.id },
        data: { dueDate: nextDueDate },
      });
      return NextResponse.json({ ok: true, dueDate: updated.dueDate.toISOString().slice(0, 10) });
    }

    if (body.action === "EDIT_BOOK") {
      const parsed = editBookSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: formatValidationError(parsed.error) },
          { status: 400 }
        );
      }
      const data = parsed.data;
      const book = await prisma.libraryBook.findFirst({
        where: { id: data.id, schoolId },
      });
      if (!book) return NextResponse.json({ error: "Book not found" }, { status: 404 });

      const activeIssued = book.totalCopies - book.availableCopies;
      const requestedTotal = data.totalCopies ?? book.totalCopies;
      if (requestedTotal < activeIssued) {
        return NextResponse.json(
          { error: `Cannot set total copies below currently issued count (${activeIssued}).` },
          { status: 400 }
        );
      }

      const updated = await prisma.libraryBook.update({
        where: { id: book.id },
        data: {
          title: data.title ?? book.title,
          author: data.author ?? book.author,
          isbn: data.isbn ?? book.isbn,
          category: data.category ?? book.category,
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
