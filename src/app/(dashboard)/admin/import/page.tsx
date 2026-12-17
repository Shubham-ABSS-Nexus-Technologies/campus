import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { BulkCsvImportClient } from "@/components/modules/BulkCsvImportClient";

export default async function AdminBulkImportPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) {
    redirect("/login");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Bulk Student &amp; Staff CSV Importer</h1>
        <p className="text-sm text-slate-500">
          Download CSV templates, validate rows in your browser, batch-create accounts, and export temporary credentials.
        </p>
      </div>
      <BulkCsvImportClient />
    </div>
  );
}
