import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { Package } from "lucide-react";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function AdminInventoryPage() {
  const session = await getSession();
  if (!session || (session.role !== Role.SCHOOL_ADMIN && session.role !== Role.ACCOUNTANT)) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const items = await prisma.inventoryItem.findMany({
    where: { schoolId },
    orderBy: { updatedAt: "desc" },
  });

  const lowStockCount = items.filter((i) => i.status === "LOW_STOCK" || i.quantity <= 5).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Campus Inventory &amp; Asset Manager</h1>
        <p className="text-sm text-slate-500">
          Track lab equipment, IT assets, furniture, and low-stock alerts ({lowStockCount} low stock).
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Package className="h-5 w-5 text-indigo-600" /> Stock Register ({items.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {items.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No inventory items logged yet.</p>
          ) : (
            items.map((item) => {
              const isLow = item.status === "LOW_STOCK" || item.quantity <= 5;
              return (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">{item.category} · Updated {new Date(item.updatedAt).toLocaleDateString("en-IN")}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-700">Qty: {item.quantity}</span>
                    <Badge variant={isLow ? "danger" : "success"}>{isLow ? "LOW STOCK" : "IN STOCK"}</Badge>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
