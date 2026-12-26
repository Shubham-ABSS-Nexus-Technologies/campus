import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AdminInventoryClient } from "@/components/modules/AdminInventoryClient";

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

  return (
    <AdminInventoryClient
      initialItems={items.map((i) => ({
        id: i.id,
        name: i.name,
        category: i.category,
        quantity: i.quantity,
        status: i.status,
        updatedAt: i.updatedAt.toISOString(),
      }))}
    />
  );
}
