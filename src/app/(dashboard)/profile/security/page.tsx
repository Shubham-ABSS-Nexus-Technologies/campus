import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TwoFactorToggleClient } from "@/components/modules/TwoFactorToggleClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function ProfileSecurityPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { twoFactorEnabled: true, email: true },
  });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Account Security &amp; Email 2FA</h1>
        <p className="text-sm text-slate-500">Protect your CampusCore login with optional 6-digit Email OTP verification.</p>
      </div>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-red-600" /> Two-Factor Authentication ({user?.email})</CardTitle></CardHeader>
        <CardContent>
          <TwoFactorToggleClient initialEnabled={Boolean(user?.twoFactorEnabled)} />
        </CardContent>
      </Card>
    </div>
  );
}
