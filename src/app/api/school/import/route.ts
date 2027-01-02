import { NextRequest, NextResponse } from "next/server";
import { Gender, InvoiceStatus, Role } from "@prisma/client";
import { z } from "zod";
import { hasActivePermission, requireAuth, type SessionPayload } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { generateTempPassword } from "@/lib/temp-password";
import { encryptField } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import { checkStudentSeatLimit } from "@/lib/plan-limits";
import { loadSchoolContactSets, normalizeEmail, normalizePhone } from "@/lib/user-uniqueness";
import { withInvoiceNumberRetry } from "@/lib/fee/invoice-number";
import {
  isBulkImportType,
  MAX_EXCEL_BYTES,
  parseUploadedSpreadsheet,
  type BulkImportType,
  type ParsedExcelRow,
} from "@/lib/excel-import";

interface ImportRowInput {
  fullName: string;
  email: string;
  rollNumber?: string;
  className?: string;
  role?: string;
  department?: string;
  phone?: string;
}

interface ImportResultRow {
  fullName: string;
  email: string;
  role: string;
  status: "CREATED" | "SKIPPED" | "ERROR";
  reason?: string;
}

export interface ImportFailureItem {
  rowNumber: number;
  reason: string;
  rowData: Record<string, string>;
}

function canImportType(session: SessionPayload, type: BulkImportType): boolean {
  if (session.role === Role.SCHOOL_ADMIN) return true;
  if (type === "fees" && session.role === Role.ACCOUNTANT) return true;
  if (type === "library" && hasActivePermission(session, "library.manage")) return true;
  if (type === "hostel" && hasActivePermission(session, "hostel.manage")) return true;
  if (type === "transport" && hasActivePermission(session, "transport.manage")) return true;
  return false;
}

const studentRowSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  email: z.string().email("Valid email is required"),
  admissionNumber: z.string().optional(),
  rollNumber: z.coerce.number().int().positive().optional(),
  className: z.string().optional(),
  sectionName: z.string().optional(),
  gender: z.string().optional(),
  phone: z.string().optional(),
});

const staffRowSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  email: z.string().email("Valid email is required"),
  role: z.string().optional(),
  designation: z.string().optional(),
  department: z.string().optional(),
  employeeCode: z.string().optional(),
  phone: z.string().optional(),
});

const classRowSchema = z.object({
  className: z.string().min(1, "Class name is required"),
  displayOrder: z.coerce.number().int().optional(),
  sectionName: z.string().min(1, "Section name is required"),
  capacity: z.coerce.number().int().min(1).max(200).optional(),
});

const feeRowSchema = z.object({
  admissionNumber: z.string().min(1, "Admission number is required"),
  title: z.string().min(2, "Invoice title is required"),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  dueDate: z.string().min(4, "Due date (YYYY-MM-DD) is required"),
});

const libraryRowSchema = z.object({
  isbn: z.string().min(3, "ISBN is required"),
  title: z.string().min(2, "Book title is required"),
  author: z.string().min(2, "Author is required"),
  category: z.string().optional(),
  totalCopies: z.coerce.number().int().min(1).optional(),
});

const hostelRowSchema = z.object({
  blockName: z.string().min(1, "Block name is required"),
  roomNumber: z.string().min(1, "Room number is required"),
  capacity: z.coerce.number().int().min(1).max(50).optional(),
  wardenName: z.string().optional(),
});

const transportRowSchema = z.object({
  routeName: z.string().min(2, "Route name is required"),
  vehicleNumber: z.string().min(2, "Vehicle number is required"),
  driverName: z.string().min(2, "Driver name is required"),
  driverPhone: z.string().min(6, "Driver phone is required"),
  stops: z.string().optional(),
});

function pickField(n: Record<string, string>, ...keys: string[]): string {
  for (const k of keys) {
    if (n[k] !== undefined && n[k] !== "") return n[k];
  }
  return "";
}

async function handleExcelMultipartImport(
  req: NextRequest,
  session: SessionPayload,
  schoolId: string
) {
  const formData = await req.formData();
  const typeRaw = String(formData.get("type") ?? "").toLowerCase().trim();
  const file = formData.get("file") as File | null;

  if (!isBulkImportType(typeRaw)) {
    return NextResponse.json({ error: "Invalid import type." }, { status: 400 });
  }
  if (!canImportType(session, typeRaw)) {
    return NextResponse.json({ error: "Forbidden for this import module." }, { status: 403 });
  }
  if (!file) {
    return NextResponse.json({ error: "Please select an Excel or CSV file." }, { status: 400 });
  }
  if (file.size > MAX_EXCEL_BYTES) {
    return NextResponse.json({ error: "File size exceeds 5MB limit." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const parsedSheet = parseUploadedSpreadsheet(buffer);
  if (parsedSheet.error) {
    return NextResponse.json({ error: parsedSheet.error }, { status: 400 });
  }

  const rows: ParsedExcelRow[] = parsedSheet.rows;
  const failures: ImportFailureItem[] = [];
  const credentials: Array<{
    fullName: string;
    email: string;
    role: string;
    identifier: string;
    temporaryPassword: string;
  }> = [];
  let inserted = 0;

  // Shared context for students/classes/fees
  const currentYear =
    typeRaw === "students" || typeRaw === "classes" || typeRaw === "fees"
      ? await prisma.academicYear.findFirst({ where: { schoolId, isCurrent: true } })
      : null;

  if ((typeRaw === "students" || typeRaw === "classes" || typeRaw === "fees") && !currentYear) {
    return NextResponse.json(
      { error: "No active academic year found. Please configure an active academic year first." },
      { status: 400 }
    );
  }

  let studentSeq =
    typeRaw === "students"
      ? (await prisma.studentProfile.count({ where: { schoolId } })) + 1
      : 0;
  let staffSeq =
    typeRaw === "staff"
      ? (await prisma.staffProfile.count({ where: { schoolId } })) + 1
      : 0;

  if (typeRaw === "students") {
    const seatCheck = await checkStudentSeatLimit(schoolId, 1);
    if (!seatCheck.allowed) {
      return NextResponse.json({ error: seatCheck.message }, { status: 402 });
    }
  }

  const { emailSet, phoneSet } =
    typeRaw === "students" || typeRaw === "staff"
      ? await loadSchoolContactSets(prisma, schoolId)
      : { emailSet: new Set<string>(), phoneSet: new Set<string>() };

  for (const row of rows) {
    const n = row.normalized;
    try {
      if (typeRaw === "students") {
        const v = studentRowSchema.safeParse({
          fullName: pickField(n, "fullname", "name", "studentname"),
          email: pickField(n, "email", "emailaddress").toLowerCase(),
          admissionNumber: pickField(n, "admissionnumber", "admno", "admissionno") || undefined,
          rollNumber: pickField(n, "rollnumber", "rollno", "roll") || undefined,
          className: pickField(n, "classname", "class", "grade") || undefined,
          sectionName: pickField(n, "sectionname", "section") || "A",
          gender: pickField(n, "gender") || "OTHER",
          phone: pickField(n, "phone", "mobile", "phonenumber") || undefined,
        });
        if (!v.success) {
          throw new Error(v.error.issues[0]?.message ?? "Invalid student row");
        }
        const d = v.data;
        const normalizedStudentEmail = normalizeEmail(d.email);
        const studentPhoneKey = normalizePhone(d.phone);

        if (emailSet.has(normalizedStudentEmail)) {
          throw new Error(`Email "${normalizedStudentEmail}" already exists in this school`);
        }
        if (studentPhoneKey && phoneSet.has(studentPhoneKey)) {
          throw new Error(`Phone number "${d.phone}" already exists in this school`);
        }

        const admNo =
          d.admissionNumber?.trim() ||
          `IMP-${new Date().getFullYear()}-${String(studentSeq).padStart(4, "0")}`;

        const existingAdm = await prisma.studentProfile.findUnique({
          where: { schoolId_admissionNumber: { schoolId, admissionNumber: admNo } },
          select: { id: true },
        });
        if (existingAdm) {
          throw new Error(`Admission number "${admNo}" already exists`);
        }

        // Resolve section
        let section = null;
        if (d.className) {
          section = await prisma.section.findFirst({
            where: {
              schoolId,
              academicYearId: currentYear!.id,
              classLevel: { name: { equals: d.className, mode: "insensitive" } },
              name: { equals: d.sectionName || "A", mode: "insensitive" },
            },
          });
          if (!section) {
            section = await prisma.section.findFirst({
              where: {
                schoolId,
                academicYearId: currentYear!.id,
                classLevel: { name: { equals: d.className, mode: "insensitive" } },
              },
            });
          }
        }
        if (!section) {
          section = await prisma.section.findFirst({
            where: { schoolId, academicYearId: currentYear!.id },
          });
        }
        if (!section) {
          throw new Error("No class section configured for the active academic year");
        }

        const parts = d.fullName.trim().split(/\s+/);
        const firstName = parts[0] ?? d.fullName;
        const lastName = parts.slice(1).join(" ") || "-";
        const genderRaw = (d.gender ?? "OTHER").toUpperCase();
        const gender =
          genderRaw === "MALE" || genderRaw === "FEMALE" ? (genderRaw as Gender) : Gender.OTHER;
        const tempPassword = generateTempPassword();
        const passwordHash = await hashPassword(tempPassword);
        const rollNumber = d.rollNumber ?? studentSeq;
        studentSeq++;

        await prisma.$transaction(async (tx) => {
          const user = await tx.user.create({
            data: {
              schoolId,
              name: d.fullName.trim(),
              email: d.email,
              phone: d.phone ?? null,
              passwordHash,
              role: Role.STUDENT,
              isActive: true,
              mustChangePassword: true,
            },
          });
          await tx.studentProfile.create({
            data: {
              schoolId,
              userId: user.id,
              academicYearId: currentYear!.id,
              sectionId: section.id,
              admissionNumber: admNo,
              rollNumber,
              firstName,
              lastName,
              dob: new Date("2010-01-01"),
              gender,
            },
          });
        });
        emailSet.add(normalizedStudentEmail);
        if (studentPhoneKey) phoneSet.add(studentPhoneKey);
        credentials.push({
          fullName: d.fullName.trim(),
          email: normalizedStudentEmail,
          role: "STUDENT",
          identifier: admNo,
          temporaryPassword: tempPassword,
        });
        inserted++;
      } else if (typeRaw === "staff") {
        const v = staffRowSchema.safeParse({
          fullName: pickField(n, "fullname", "name", "staffname"),
          email: pickField(n, "email", "emailaddress").toLowerCase(),
          role: pickField(n, "role") || "TEACHER",
          designation: pickField(n, "designation") || undefined,
          department: pickField(n, "department") || undefined,
          employeeCode: pickField(n, "employeecode", "empcode", "code") || undefined,
          phone: pickField(n, "phone", "mobile") || undefined,
        });
        if (!v.success) {
          throw new Error(v.error.issues[0]?.message ?? "Invalid staff row");
        }
        const d = v.data;
        const rawRole = (d.role ?? "TEACHER").toUpperCase().trim();
        const allowedStaffRoles = new Set([
          "TEACHER",
          "ACCOUNTANT",
          "GATEKEEPER",
          "LIBRARIAN",
          "WARDEN",
          "RECEPTIONIST",
          "HR_MANAGER",
          "TPO",
        ]);
        if (!allowedStaffRoles.has(rawRole)) {
          throw new Error(`Unsupported staff role "${rawRole}"`);
        }

        const normalizedStaffEmail = normalizeEmail(d.email);
        const staffPhoneKey = normalizePhone(d.phone);
        if (emailSet.has(normalizedStaffEmail)) {
          throw new Error(`Email "${normalizedStaffEmail}" already exists in this school`);
        }
        if (staffPhoneKey && phoneSet.has(staffPhoneKey)) {
          throw new Error(`Phone number "${d.phone}" already exists in this school`);
        }

        const empCode =
          d.employeeCode?.trim() || `EMP-${String(staffSeq).padStart(4, "0")}`;
        const existingCode = await prisma.staffProfile.findUnique({
          where: { schoolId_employeeCode: { schoolId, employeeCode: empCode } },
          select: { id: true },
        });
        if (existingCode) {
          throw new Error(`Employee code "${empCode}" already exists`);
        }
        staffSeq++;

        const tempPassword = generateTempPassword();
        const passwordHash = await hashPassword(tempPassword);
        await prisma.$transaction(async (tx) => {
          const user = await tx.user.create({
            data: {
              schoolId,
              name: d.fullName.trim(),
              email: d.email,
              phone: d.phone ?? null,
              passwordHash,
              role: rawRole as Role,
              isActive: true,
              mustChangePassword: true,
            },
          });
          await tx.staffProfile.create({
            data: {
              schoolId,
              userId: user.id,
              employeeCode: empCode,
              designation: d.designation?.trim() || (rawRole === "TEACHER" ? "Faculty" : rawRole),
              department: d.department?.trim() || "General",
              joiningDate: new Date(),
              salaryEncrypted: encryptField("40000"),
            },
          });
        });
        emailSet.add(normalizedStaffEmail);
        if (staffPhoneKey) phoneSet.add(staffPhoneKey);
        credentials.push({
          fullName: d.fullName.trim(),
          email: normalizedStaffEmail,
          role: rawRole,
          identifier: empCode,
          temporaryPassword: tempPassword,
        });
        inserted++;
      } else if (typeRaw === "classes") {
        const v = classRowSchema.safeParse({
          className: pickField(n, "classname", "class", "name"),
          displayOrder: pickField(n, "displayorder", "order") || undefined,
          sectionName: pickField(n, "sectionname", "section") || "A",
          capacity: pickField(n, "capacity") || 40,
        });
        if (!v.success) {
          throw new Error(v.error.issues[0]?.message ?? "Invalid class row");
        }
        const d = v.data;

        let classLevel = await prisma.classLevel.findUnique({
          where: { schoolId_name: { schoolId, name: d.className.trim() } },
        });
        if (!classLevel) {
          const count = await prisma.classLevel.count({ where: { schoolId } });
          classLevel = await prisma.classLevel.create({
            data: {
              schoolId,
              name: d.className.trim(),
              displayOrder: d.displayOrder ?? count + 1,
            },
          });
        }

        const existingSec = await prisma.section.findFirst({
          where: {
            schoolId,
            academicYearId: currentYear!.id,
            classLevelId: classLevel.id,
            name: { equals: d.sectionName.trim(), mode: "insensitive" },
          },
        });
        if (existingSec) {
          throw new Error(`Section "${d.className} - ${d.sectionName}" already exists`);
        }

        await prisma.section.create({
          data: {
            schoolId,
            academicYearId: currentYear!.id,
            classLevelId: classLevel.id,
            name: d.sectionName.trim().toUpperCase(),
            capacity: d.capacity ?? 40,
          },
        });
        inserted++;
      } else if (typeRaw === "fees") {
        const v = feeRowSchema.safeParse({
          admissionNumber: pickField(n, "admissionnumber", "admno", "admissionno"),
          title: pickField(n, "title", "invoicetitle", "description"),
          amount: pickField(n, "amount", "totalamount", "fee"),
          dueDate: pickField(n, "duedate", "date"),
        });
        if (!v.success) {
          throw new Error(v.error.issues[0]?.message ?? "Invalid fee row");
        }
        const d = v.data;

        const student = await prisma.studentProfile.findUnique({
          where: {
            schoolId_admissionNumber: {
              schoolId,
              admissionNumber: d.admissionNumber.trim(),
            },
          },
          select: { id: true },
        });
        if (!student) {
          throw new Error(`Student with admission "${d.admissionNumber}" not found`);
        }

        const parsedDate = new Date(d.dueDate);
        if (Number.isNaN(parsedDate.getTime())) {
          throw new Error(`Invalid due date "${d.dueDate}"`);
        }

        await withInvoiceNumberRetry(async ({ attempt }) => {
          const invNum =
            attempt === 0
              ? `INV-${Date.now().toString().slice(-6)}-${row.rowNumber}`
              : `INV-${Date.now().toString().slice(-6)}-${row.rowNumber}-${attempt}`;
          await prisma.feeInvoice.create({
            data: {
              schoolId,
              academicYearId: currentYear!.id,
              studentId: student.id,
              invoiceNumber: invNum,
              title: d.title.trim(),
              dueDate: parsedDate,
              baseAmount: d.amount,
              totalAmount: d.amount,
              status: InvoiceStatus.PENDING,
            },
          });
        });
        inserted++;
      } else if (typeRaw === "library") {
        const v = libraryRowSchema.safeParse({
          isbn: pickField(n, "isbn", "bookisbn"),
          title: pickField(n, "title", "booktitle", "name"),
          author: pickField(n, "author", "authorname"),
          category: pickField(n, "category", "genre") || "General",
          totalCopies: pickField(n, "totalcopies", "copies", "quantity") || 1,
        });
        if (!v.success) {
          throw new Error(v.error.issues[0]?.message ?? "Invalid library book row");
        }
        const d = v.data;

        const existingBook = await prisma.libraryBook.findUnique({
          where: { schoolId_isbn: { schoolId, isbn: d.isbn.trim() } },
          select: { id: true },
        });
        if (existingBook) {
          throw new Error(`ISBN "${d.isbn}" already exists in library`);
        }

        const copies = d.totalCopies ?? 1;
        await prisma.libraryBook.create({
          data: {
            schoolId,
            isbn: d.isbn.trim(),
            title: d.title.trim(),
            author: d.author.trim(),
            category: d.category?.trim() || "General",
            totalCopies: copies,
            availableCopies: copies,
          },
        });
        inserted++;
      } else if (typeRaw === "hostel") {
        const v = hostelRowSchema.safeParse({
          blockName: pickField(n, "blockname", "block", "hostel"),
          roomNumber: pickField(n, "roomnumber", "roomno", "room"),
          capacity: pickField(n, "capacity", "beds") || 4,
          wardenName: pickField(n, "wardenname", "warden") || undefined,
        });
        if (!v.success) {
          throw new Error(v.error.issues[0]?.message ?? "Invalid hostel room row");
        }
        const d = v.data;

        const existingRoom = await prisma.hostelRoom.findUnique({
          where: {
            schoolId_blockName_roomNumber: {
              schoolId,
              blockName: d.blockName.trim(),
              roomNumber: d.roomNumber.trim(),
            },
          },
          select: { id: true },
        });
        if (existingRoom) {
          throw new Error(`Room "${d.blockName} #${d.roomNumber}" already exists`);
        }

        await prisma.hostelRoom.create({
          data: {
            schoolId,
            blockName: d.blockName.trim(),
            roomNumber: d.roomNumber.trim(),
            capacity: d.capacity ?? 4,
            wardenName: d.wardenName?.trim() || null,
          },
        });
        inserted++;
      } else if (typeRaw === "transport") {
        const v = transportRowSchema.safeParse({
          routeName: pickField(n, "routename", "route", "name"),
          vehicleNumber: pickField(n, "vehiclenumber", "busnumber", "vehicle"),
          driverName: pickField(n, "drivername", "driver"),
          driverPhone: pickField(n, "driverphone", "phone", "mobile"),
          stops: pickField(n, "stops", "stopnames") || "",
        });
        if (!v.success) {
          throw new Error(v.error.issues[0]?.message ?? "Invalid transport route row");
        }
        const d = v.data;

        const existingRoute = await prisma.busRoute.findFirst({
          where: { schoolId, routeName: { equals: d.routeName.trim(), mode: "insensitive" } },
          select: { id: true },
        });
        if (existingRoute) {
          throw new Error(`Route "${d.routeName}" already exists`);
        }

        const stopsArray = (d.stops ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((name, idx) => ({
            name,
            pickupTime: `${7 + Math.floor(idx / 2)}:${idx % 2 === 0 ? "15" : "45"} AM`,
            dropTime: `${2 + Math.floor(idx / 2)}:${idx % 2 === 0 ? "30" : "55"} PM`,
          }));

        await prisma.busRoute.create({
          data: {
            schoolId,
            routeName: d.routeName.trim(),
            vehicleNumber: d.vehicleNumber.trim().toUpperCase(),
            driverName: d.driverName.trim(),
            driverPhone: d.driverPhone.trim(),
            stops: stopsArray,
          },
        });
        inserted++;
      }
    } catch (err) {
      failures.push({
        rowNumber: row.rowNumber,
        reason: err instanceof Error ? err.message : "Failed to import row",
        rowData: row.raw,
      });
    }
  }

  let importId: string | null = null;
  if (credentials.length > 0) {
    const encryptedPayload = encryptField(JSON.stringify(credentials));
    if (encryptedPayload) {
      await prisma.importCredentialBatch.deleteMany({
        where: { schoolId, expiresAt: { lt: new Date() } },
      });
      const batch = await prisma.importCredentialBatch.create({
        data: {
          schoolId,
          createdByUserId: session.userId,
          importType: typeRaw,
          encryptedPayload,
          expiresAt: new Date(Date.now() + 15 * 60_000),
        },
        select: { id: true },
      });
      importId = batch.id;
    }
  }

  await recordAuditLog({
    schoolId,
    userId: session.userId,
    action: "CREATE",
    entityType: "BULK_EXCEL_IMPORT",
    entityId: schoolId,
    newData: {
      type: typeRaw,
      total: rows.length,
      inserted,
      failed: failures.length,
      actorUserId: session.userId,
      importId,
    },
  });

  const credentialCount = credentials.length;
  return NextResponse.json({
    total: rows.length,
    inserted,
    failed: failures.length,
    failures,
    importId,
    credentialCount,
  });
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const session = await requireAuth();
      const schoolId = assertTenantId(session.schoolId);
      return await handleExcelMultipartImport(req, session, schoolId);
    }

    // Legacy JSON CSV importer (used by BulkCsvImportClient)
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();
    const type = body?.type === "staff" ? "staff" : "students";
    const rows: ImportRowInput[] = Array.isArray(body?.rows) ? body.rows : [];

    if (rows.length === 0) {
      return NextResponse.json({ error: "No rows provided for import." }, { status: 400 });
    }
    if (rows.length > 500) {
      return NextResponse.json({ error: "Maximum 500 rows per batch." }, { status: 400 });
    }

    if (type === "students") {
      const seatCheck = await checkStudentSeatLimit(schoolId, rows.length);
      if (!seatCheck.allowed) {
        return NextResponse.json({ error: seatCheck.message }, { status: 402 });
      }
    }

    const [{ emailSet: existingEmailSet, phoneSet: existingPhoneSet }, currentYear, sections] =
      await Promise.all([
        loadSchoolContactSets(prisma, schoolId),
        prisma.academicYear.findFirst({ where: { schoolId, isCurrent: true } }),
        prisma.section.findMany({
          where: { schoolId },
          include: { classLevel: { select: { name: true } } },
          orderBy: { name: "asc" },
        }),
      ]);

    const sectionByClassName = new Map<string, string>();
    for (const sec of sections) {
      const key = sec.classLevel.name.toLowerCase().trim();
      if (!sectionByClassName.has(key)) {
        sectionByClassName.set(key, sec.id);
      }
    }
    const defaultSectionId = sections[0]?.id ?? null;

    let createdCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    const results: ImportResultRow[] = [];
    const createdCredentials: Array<{
      fullName: string;
      email: string;
      role: string;
      identifier: string;
      temporaryPassword: string;
    }> = [];
    const seenEmailsInBatch = new Set<string>();
    const seenPhonesInBatch = new Set<string>();

    let studentSeq = (await prisma.studentProfile.count({ where: { schoolId } })) + 1;
    let staffSeq = (await prisma.staffProfile.count({ where: { schoolId } })) + 1;

    for (const row of rows) {
      const fullName = String(row.fullName ?? "").trim();
      const email = normalizeEmail(row.email);
      const phone = String(row.phone ?? "").trim() || null;
      const phoneKey = normalizePhone(phone);

      if (!fullName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errorCount++;
        results.push({
          fullName: fullName || "(Missing)",
          email: email || "(Missing)",
          role: type === "students" ? "STUDENT" : String(row.role ?? "TEACHER"),
          status: "ERROR",
          reason: "Invalid name or email format",
        });
        continue;
      }

      if (existingEmailSet.has(email) || seenEmailsInBatch.has(email)) {
        skippedCount++;
        results.push({
          fullName,
          email,
          role: type === "students" ? "STUDENT" : String(row.role ?? "TEACHER"),
          status: "SKIPPED",
          reason: "Duplicate email already exists in this school",
        });
        continue;
      }
      if (phoneKey && (existingPhoneSet.has(phoneKey) || seenPhonesInBatch.has(phoneKey))) {
        skippedCount++;
        results.push({
          fullName,
          email,
          role: type === "students" ? "STUDENT" : String(row.role ?? "TEACHER"),
          status: "SKIPPED",
          reason: "Duplicate phone number already exists in this school",
        });
        continue;
      }
      seenEmailsInBatch.add(email);
      if (phoneKey) seenPhonesInBatch.add(phoneKey);

      const tempPassword = generateTempPassword();
      const passwordHash = await hashPassword(tempPassword);

      try {
        if (type === "students") {
          const classKey = String(row.className ?? "").toLowerCase().trim();
          const resolvedSectionId =
            (classKey ? sectionByClassName.get(classKey) : undefined) ?? defaultSectionId;
          const parts = fullName.split(/\s+/);
          const firstName = parts[0] ?? fullName;
          const lastName = parts.slice(1).join(" ") || "-";
          const rollNum = Number(row.rollNumber) || studentSeq;
          const admNo = `IMP-${new Date().getFullYear()}-${String(studentSeq).padStart(4, "0")}`;
          studentSeq++;

          await prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
              data: {
                schoolId,
                name: fullName,
                email,
                phone,
                passwordHash,
                role: Role.STUDENT,
                isActive: true,
                mustChangePassword: true,
              },
            });

            if (resolvedSectionId && currentYear) {
              await tx.studentProfile.create({
                data: {
                  schoolId,
                  userId: user.id,
                  academicYearId: currentYear.id,
                  sectionId: resolvedSectionId,
                  admissionNumber: admNo,
                  rollNumber: rollNum,
                  firstName,
                  lastName,
                  dob: new Date("2010-01-01"),
                  gender: Gender.OTHER,
                },
              });
            }
          });

          createdCount++;
          createdCredentials.push({
            fullName,
            email,
            role: "STUDENT",
            identifier: admNo,
            temporaryPassword: tempPassword,
          });
          results.push({
            fullName,
            email,
            role: "STUDENT",
            status: "CREATED",
          });
        } else {
          const rawRole = String(row.role ?? "TEACHER").toUpperCase().trim();
          if (!["TEACHER", "ACCOUNTANT", "GATEKEEPER"].includes(rawRole)) {
            errorCount++;
            results.push({
              fullName,
              email,
              role: rawRole,
              status: "ERROR",
              reason: "Role must be TEACHER, ACCOUNTANT, or GATEKEEPER",
            });
            continue;
          }

          const empCode = `IMP-STF-${String(staffSeq).padStart(4, "0")}`;
          staffSeq++;

          await prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
              data: {
                schoolId,
                name: fullName,
                email,
                phone,
                passwordHash,
                role: rawRole as Role,
                isActive: true,
                mustChangePassword: true,
              },
            });

            await tx.staffProfile.create({
              data: {
                schoolId,
                userId: user.id,
                employeeCode: empCode,
                designation: rawRole === "TEACHER" ? "Faculty" : rawRole,
                department: String(row.department ?? "General").trim() || "General",
                joiningDate: new Date(),
                salaryEncrypted: encryptField("40000"),
              },
            });
          });

          createdCount++;
          createdCredentials.push({
            fullName,
            email,
            role: rawRole,
            identifier: empCode,
            temporaryPassword: tempPassword,
          });
          results.push({
            fullName,
            email,
            role: rawRole,
            status: "CREATED",
          });
        }
      } catch (err) {
        errorCount++;
        results.push({
          fullName,
          email,
          role: type === "students" ? "STUDENT" : String(row.role ?? "TEACHER"),
          status: "ERROR",
          reason: err instanceof Error ? err.message.slice(0, 80) : "Insert failed",
        });
      }
    }

    let importId: string | null = null;
    if (createdCredentials.length > 0) {
      const encryptedPayload = encryptField(JSON.stringify(createdCredentials));
      if (encryptedPayload) {
        await prisma.importCredentialBatch.deleteMany({
          where: { schoolId, expiresAt: { lt: new Date() } },
        });
        const batch = await prisma.importCredentialBatch.create({
          data: {
            schoolId,
            createdByUserId: session.userId,
            importType: type,
            encryptedPayload,
            expiresAt: new Date(Date.now() + 15 * 60_000),
          },
          select: { id: true },
        });
        importId = batch.id;
      }
    }

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "BULK_USERS_IMPORTED",
      entityId: schoolId,
      newData: {
        type,
        createdCount,
        skippedCount,
        errorCount,
        actorUserId: session.userId,
        importId,
      },
    });

    return NextResponse.json({
      createdCount,
      skippedCount,
      errorCount,
      results,
      importId,
      credentialCount: createdCredentials.length,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Import failed";
    return NextResponse.json(
      { error: msg },
      { status: msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 400 }
    );
  }
}
