import { NextRequest, NextResponse } from "next/server";
import { Gender, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { encryptField } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";
import { checkStudentSeatLimit } from "@/lib/plan-limits";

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
  temporaryPassword: string;
  status: "CREATED" | "SKIPPED" | "ERROR";
  reason?: string;
}

function generateTempPassword(): string {
  return `Campus@${Math.random().toString(36).slice(2, 6).toUpperCase()}26`;
}

export async function POST(req: NextRequest) {
  try {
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

    const normalizedEmails = rows
      .map((r) => String(r.email ?? "").toLowerCase().trim())
      .filter(Boolean);

    const existingUsers = await prisma.user.findMany({
      where: { email: { in: normalizedEmails } },
      select: { email: true },
    });
    const existingSet = new Set(existingUsers.map((u) => u.email.toLowerCase()));

    const [currentYear, sections] = await Promise.all([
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
    const seenInBatch = new Set<string>();

    let studentSeq = (await prisma.studentProfile.count({ where: { schoolId } })) + 1;
    let staffSeq = (await prisma.staffProfile.count({ where: { schoolId } })) + 1;

    for (const row of rows) {
      const fullName = String(row.fullName ?? "").trim();
      const email = String(row.email ?? "").toLowerCase().trim();
      const phone = String(row.phone ?? "").trim() || null;

      if (!fullName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errorCount++;
        results.push({
          fullName: fullName || "(Missing)",
          email: email || "(Missing)",
          role: type === "students" ? "STUDENT" : String(row.role ?? "TEACHER"),
          temporaryPassword: "",
          status: "ERROR",
          reason: "Invalid name or email format",
        });
        continue;
      }

      if (existingSet.has(email) || seenInBatch.has(email)) {
        skippedCount++;
        results.push({
          fullName,
          email,
          role: type === "students" ? "STUDENT" : String(row.role ?? "TEACHER"),
          temporaryPassword: "",
          status: "SKIPPED",
          reason: "Duplicate email already exists",
        });
        continue;
      }
      seenInBatch.add(email);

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
          results.push({
            fullName,
            email,
            role: "STUDENT",
            temporaryPassword: tempPassword,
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
              temporaryPassword: "",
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
          results.push({
            fullName,
            email,
            role: rawRole,
            temporaryPassword: tempPassword,
            status: "CREATED",
          });
        }
      } catch (err) {
        errorCount++;
        results.push({
          fullName,
          email,
          role: type === "students" ? "STUDENT" : String(row.role ?? "TEACHER"),
          temporaryPassword: "",
          status: "ERROR",
          reason: err instanceof Error ? err.message.slice(0, 80) : "Insert failed",
        });
      }
    }

    void logAudit({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "BULK_USERS_IMPORTED",
      entityId: schoolId,
      newData: { type, createdCount, skippedCount, errorCount },
    });

    return NextResponse.json({
      createdCount,
      skippedCount,
      errorCount,
      results,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Import failed";
    return NextResponse.json(
      { error: msg },
      { status: msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 400 }
    );
  }
}
