import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { isCloudStorageConfigured } from "@/lib/storage";
import { isWhatsAppConfigured } from "@/lib/whatsapp";
import { AdminIntegrationsClient } from "@/components/modules/AdminIntegrationsClient";

export default async function AdminIntegrationsPage() {
  const session = await getSession();
  if (!session || (session.role !== Role.SCHOOL_ADMIN && session.role !== Role.ACCOUNTANT)) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { biometricApiKeyPrefix: true, whatsappEnabled: true },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Indian School Integrations Hub</h1>
        <p className="text-sm text-slate-500">
          Tally Prime XML export, Biometric/RFID attendance webhook, Cloud Storage (R2/S3), and WhatsApp Cloud API.
        </p>
      </div>
      <AdminIntegrationsClient
        biometricKeyPrefix={school?.biometricApiKeyPrefix ?? ""}
        storageConfigured={isCloudStorageConfigured()}
        whatsappConfigured={isWhatsAppConfigured()}
        whatsappEnabled={school?.whatsappEnabled ?? false}
      />
    </div>
  );
}
