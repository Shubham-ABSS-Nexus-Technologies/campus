import { ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getParentContext } from "@/lib/parent-context";
import {
  StudentSettingsClient,
  type StudentNotificationPrefs,
} from "@/components/student/StudentSettingsClient";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

const DEFAULT_PREFS: StudentNotificationPrefs = {
  examAlerts: true,
  feeReminders: true,
  attendanceUpdates: true,
  libraryDueAlerts: true,
  campusNotices: true,
};

export default async function ParentSettingsPage() {
  const { session } = await getParentContext();

  const [user, loginHistory] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.userId },
      select: { passwordHash: true, notificationPrefs: true },
    }),
    prisma.loginActivity.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const rawPrefs = (user?.notificationPrefs ?? {}) as Partial<StudentNotificationPrefs>;
  const initialPrefs: StudentNotificationPrefs = {
    examAlerts: rawPrefs.examAlerts ?? DEFAULT_PREFS.examAlerts,
    feeReminders: rawPrefs.feeReminders ?? DEFAULT_PREFS.feeReminders,
    attendanceUpdates: rawPrefs.attendanceUpdates ?? DEFAULT_PREFS.attendanceUpdates,
    libraryDueAlerts: rawPrefs.libraryDueAlerts ?? DEFAULT_PREFS.libraryDueAlerts,
    campusNotices: rawPrefs.campusNotices ?? DEFAULT_PREFS.campusNotices,
  };

  return (
    <div className="space-y-8">
      <StudentSettingsClient
        hasPassword={Boolean(user?.passwordHash && user.passwordHash.trim().length > 0)}
        initialPrefs={initialPrefs}
        apiEndpoint="/api/parent/settings"
      />

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-5 w-5 text-red-600" />
            Recent Login Activity
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {loginHistory.length > 0 ? (
            loginHistory.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-800">
                    IP: {log.ipAddress ?? "Unknown"} · {new Date(log.createdAt).toLocaleString("en-IN")}
                  </p>
                  <p className="text-slate-500 truncate max-w-md">{log.userAgent ?? "Browser"}</p>
                </div>
                <Badge variant={log.status === "SUCCESS" ? "success" : "danger"}>{log.status}</Badge>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">No recent login history recorded yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
