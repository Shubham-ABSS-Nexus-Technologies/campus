import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { generateTemplateWorkbook, isBulkImportType } from "@/lib/excel-import";

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const typeParam = req.nextUrl.searchParams.get("type")?.toLowerCase().trim() ?? "";

    if (!isBulkImportType(typeParam)) {
      return NextResponse.json(
        { error: "Invalid template type. Supported: students, staff, classes, fees, library, hostel, transport." },
        { status: 400 }
      );
    }

    const buffer = generateTemplateWorkbook(typeParam);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${typeParam}_import_template.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "UNAUTHORIZED" ? 401 : 403 }
    );
  }
}
