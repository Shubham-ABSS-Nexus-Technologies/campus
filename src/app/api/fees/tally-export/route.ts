import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { toSafeCsvCell } from "@/lib/utils";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function toTallyDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.ACCOUNTANT]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "PAYROLL");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }

    const fromStr = req.nextUrl.searchParams.get("from");
    const toStr = req.nextUrl.searchParams.get("to");
    const format = req.nextUrl.searchParams.get("format") ?? "xml";

    const dateFilter =
      fromStr || toStr
        ? {
            ...(fromStr ? { gte: new Date(fromStr) } : {}),
            ...(toStr ? { lte: new Date(`${toStr}T23:59:59Z`) } : {}),
          }
        : undefined;

    const [payments, expenses] = await Promise.all([
      prisma.feePayment.findMany({
        where: { schoolId, status: "SUCCESS", ...(dateFilter ? { paidAt: dateFilter } : {}) },
        include: { student: true, invoice: true },
        orderBy: { paidAt: "asc" },
      }),
      prisma.schoolExpense.findMany({
        where: { schoolId, ...(dateFilter ? { expenseDate: dateFilter } : {}) },
        orderBy: { expenseDate: "asc" },
      }),
    ]);

    if (format === "csv") {
      const rows = [
        "Type,Date,Ref,Party,Category,Amount",
        ...payments.map(
          (p) =>
            [
              "RECEIPT",
              p.paidAt.toISOString().slice(0, 10),
              toSafeCsvCell(p.receiptNumber),
              toSafeCsvCell(`${p.student.firstName} ${p.student.lastName}`),
              p.paymentMethod,
              Number(p.amount),
            ].join(",")
        ),
        ...expenses.map(
          (e) =>
            [
              "PAYMENT",
              e.expenseDate.toISOString().slice(0, 10),
              toSafeCsvCell(`EXP-${e.id.slice(-5)}`),
              toSafeCsvCell(e.vendor ?? "Vendor"),
              e.category,
              -Number(e.amount),
            ].join(",")
        ),
      ];
      return new NextResponse(rows.join("\n"), {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="campuscore-ledger.csv"`,
        },
      });
    }

    const receiptVouchers = payments
      .map(
        (p) => `
      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="Receipt" ACTION="Create">
          <DATE>${toTallyDate(p.paidAt)}</DATE>
          <VOUCHERNUMBER>${escapeXml(p.receiptNumber)}</VOUCHERNUMBER>
          <PARTYLEDGERNAME>${escapeXml(`${p.student.firstName} ${p.student.lastName} (${p.student.admissionNumber})`)}</PARTYLEDGERNAME>
          <NARRATION>${escapeXml(`${p.invoice.title} via ${p.paymentMethod}`)}</NARRATION>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Fee Income</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${Number(p.amount).toFixed(2)}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>${p.paymentMethod === "CASH" ? "Cash" : "Bank Account"}</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-${Number(p.amount).toFixed(2)}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
        </VOUCHER>
      </TALLYMESSAGE>`
      )
      .join("");

    const expenseVouchers = expenses
      .map(
        (e) => `
      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="Payment" ACTION="Create">
          <DATE>${toTallyDate(e.expenseDate)}</DATE>
          <VOUCHERNUMBER>EXP-${escapeXml(e.id.slice(-6))}</VOUCHERNUMBER>
          <PARTYLEDGERNAME>${escapeXml(e.vendor ?? e.category)}</PARTYLEDGERNAME>
          <NARRATION>${escapeXml(e.title)}</NARRATION>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>${escapeXml(e.category)} Expenses</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-${Number(e.amount).toFixed(2)}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Bank Account</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${Number(e.amount).toFixed(2)}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
        </VOUCHER>
      </TALLYMESSAGE>`
      )
      .join("");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME></REQUESTDESC>
      <REQUESTDATA>${receiptVouchers}${expenseVouchers}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;

    return new NextResponse(xml, {
      headers: {
        "Content-Type": "application/xml",
        "Content-Disposition": `attachment; filename="tally-prime-vouchers.xml"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
