import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { BulkCsvImportClient } from "@/components/modules/BulkCsvImportClient";
import { BulkExcelImport } from "@/components/school/BulkExcelImport";

export default async function AdminBulkImportPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) {
    redirect("/login");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Bulk Student &amp; Staff Importer</h1>
          <p className="text-sm text-slate-500">
            Download Excel/CSV templates, validate rows, batch-create accounts, and export failed rows.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <BulkExcelImport type="students" />
          <BulkExcelImport type="staff" />
          <BulkExcelImport type="classes" />
          <BulkExcelImport type="fees" />
        </div>
      </div>
      <BulkCsvImportClient />
    </div>
  );
}
