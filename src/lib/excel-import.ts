import * as XLSX from "xlsx";

export type BulkImportType =
  | "students"
  | "staff"
  | "classes"
  | "fees"
  | "library"
  | "hostel"
  | "transport";

export const MAX_EXCEL_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_EXCEL_ROWS = 2000;

interface TemplateDef {
  label: string;
  headers: string[];
  colWidths: number[];
  sampleRows: Record<string, string | number>[];
}

export const TEMPLATE_DEFINITIONS: Record<BulkImportType, TemplateDef> = {
  students: {
    label: "Students",
    headers: [
      "fullName",
      "email",
      "admissionNumber",
      "rollNumber",
      "className",
      "sectionName",
      "gender",
      "phone",
    ],
    colWidths: [24, 28, 18, 12, 14, 12, 12, 16],
    sampleRows: [
      {
        fullName: "Aarav Sharma",
        email: "aarav.sharma@student.edu",
        admissionNumber: "ADM-2026-101",
        rollNumber: 1,
        className: "Class 10",
        sectionName: "A",
        gender: "MALE",
        phone: "9876543210",
      },
      {
        fullName: "Ananya Verma",
        email: "ananya.verma@student.edu",
        admissionNumber: "ADM-2026-102",
        rollNumber: 2,
        className: "Class 10",
        sectionName: "A",
        gender: "FEMALE",
        phone: "9876543211",
      },
    ],
  },
  staff: {
    label: "Staff & Teachers",
    headers: [
      "fullName",
      "email",
      "role",
      "designation",
      "department",
      "employeeCode",
      "phone",
    ],
    colWidths: [24, 28, 16, 22, 18, 16, 16],
    sampleRows: [
      {
        fullName: "Priya Nair",
        email: "priya.nair@school.edu",
        role: "TEACHER",
        designation: "PGT Mathematics",
        department: "Mathematics",
        employeeCode: "EMP-101",
        phone: "9876500001",
      },
      {
        fullName: "Rohan Kulkarni",
        email: "rohan.kulkarni@school.edu",
        role: "ACCOUNTANT",
        designation: "Senior Accountant",
        department: "Finance",
        employeeCode: "EMP-102",
        phone: "9876500002",
      },
    ],
  },
  classes: {
    label: "Classes & Sections",
    headers: ["className", "displayOrder", "sectionName", "capacity"],
    colWidths: [18, 14, 14, 12],
    sampleRows: [
      { className: "Class 9", displayOrder: 9, sectionName: "A", capacity: 40 },
      { className: "Class 9", displayOrder: 9, sectionName: "B", capacity: 40 },
    ],
  },
  fees: {
    label: "Fee Invoices",
    headers: ["admissionNumber", "title", "amount", "dueDate"],
    colWidths: [20, 28, 14, 14],
    sampleRows: [
      {
        admissionNumber: "ADM-2026-101",
        title: "Q1 Tuition Fee (Apr-Jun)",
        amount: 12500,
        dueDate: "2026-04-15",
      },
      {
        admissionNumber: "ADM-2026-102",
        title: "Q1 Tuition Fee (Apr-Jun)",
        amount: 12500,
        dueDate: "2026-04-15",
      },
    ],
  },
  library: {
    label: "Library Books",
    headers: ["isbn", "title", "author", "category", "totalCopies"],
    colWidths: [18, 30, 24, 18, 14],
    sampleRows: [
      {
        isbn: "978-0134685991",
        title: "Effective Java (3rd Edition)",
        author: "Joshua Bloch",
        category: "Computer Science",
        totalCopies: 5,
      },
      {
        isbn: "978-8177091878",
        title: "Concepts of Physics Vol 1",
        author: "H.C. Verma",
        category: "Physics",
        totalCopies: 12,
      },
    ],
  },
  hostel: {
    label: "Hostel Rooms",
    headers: ["blockName", "roomNumber", "capacity", "wardenName"],
    colWidths: [18, 14, 12, 24],
    sampleRows: [
      { blockName: "Boys Block A", roomNumber: "101", capacity: 4, wardenName: "Mr. Suresh Yadav" },
      { blockName: "Girls Block B", roomNumber: "201", capacity: 3, wardenName: "Mrs. Kavita Rao" },
    ],
  },
  transport: {
    label: "Transport Routes",
    headers: ["routeName", "vehicleNumber", "driverName", "driverPhone", "stops"],
    colWidths: [22, 16, 22, 16, 36],
    sampleRows: [
      {
        routeName: "Route 1 - North City",
        vehicleNumber: "DL-01-PC-4421",
        driverName: "Ramesh Kumar",
        driverPhone: "9811223344",
        stops: "Metro Gate, Civil Lines, Main Square",
      },
      {
        routeName: "Route 2 - South Avenue",
        vehicleNumber: "DL-01-PC-4422",
        driverName: "Mahesh Singh",
        driverPhone: "9811223345",
        stops: "Green Park, Ring Road, Sector 14",
      },
    ],
  },
};

export function isBulkImportType(val: string): val is BulkImportType {
  return val in TEMPLATE_DEFINITIONS;
}

export function generateTemplateWorkbook(type: BulkImportType): Buffer {
  const def = TEMPLATE_DEFINITIONS[type];
  const ws = XLSX.utils.json_to_sheet(def.sampleRows, { header: def.headers });
  ws["!cols"] = def.colWidths.map((wch) => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, def.label.slice(0, 31));
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

export interface ParsedExcelRow {
  rowNumber: number;
  raw: Record<string, string>;
  normalized: Record<string, string>;
}

export function normalizeHeaderKey(key: string): string {
  return key.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

export function parseUploadedSpreadsheet(
  buffer: Buffer,
  maxRows = MAX_EXCEL_ROWS
): { rows: ParsedExcelRow[]; error?: string } {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    return { rows: [], error: "The uploaded spreadsheet has no sheets." };
  }

  const sheet = wb.Sheets[firstSheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
  });

  if (rawObjects.length === 0) {
    return { rows: [], error: "The uploaded file has no data rows." };
  }

  if (rawObjects.length > maxRows) {
    return {
      rows: [],
      error: `Too many rows (${rawObjects.length}). Maximum ${maxRows} rows per upload.`,
    };
  }

  const rows: ParsedExcelRow[] = rawObjects.map((obj, idx) => {
    const raw: Record<string, string> = {};
    const normalized: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj)) {
      const cleanKey = k.trim();
      const strVal = v === null || v === undefined ? "" : String(v).trim();
      raw[cleanKey] = strVal;
      normalized[normalizeHeaderKey(cleanKey)] = strVal;
    }
    return {
      rowNumber: idx + 2, // Excel row 1 is headers
      raw,
      normalized,
    };
  });

  return { rows };
}
