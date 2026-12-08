import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { IndianRupee } from "lucide-react";
import { getSession } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

export default async function AccountantDashboard() {
  const session = await getSession();
  if (!session || session.role !== Role.ACCOUNTANT) redirect("/login");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Accountant & Fee Desk</h1>
        <p className="text-sm text-slate-500">Manage fee structures, offline cash/cheque collections, and daily reports.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-emerald-600" />
            Fee Management Module (Ready in Step 4)
          </CardTitle>
          <Badge variant="default">Step 4</Badge>
        </CardHeader>
        <CardContent className="text-sm text-slate-600">
          Your RBAC session and tenant isolation are active. Fee heads, installment generation, mock UPI/Card checkout, and PDF receipts will be wired here in Step 4.
        </CardContent>
      </Card>
    </div>
  );
}
