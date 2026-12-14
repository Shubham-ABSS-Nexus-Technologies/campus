import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import {
  StudentSettingsClient,
  type StudentNotificationPrefs,
} from "@/components/student/StudentSettingsClient";

const DEFAULT_PREFS: StudentNotificationPrefs = {
  examAlerts: true,
  feeReminders: true,
  attendanceUpdates: true,
  libraryDueAlerts: true,
  campusNotices: true,
};

export default async function TeacherSettingsPage() {
  const { session } = await getTeacherContext();

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { passwordHash: true, notificationPrefs: true },
  });

  const rawPrefs = (user?.notificationPrefs ?? {}) as Partial<StudentNotificationPrefs>;
  const initialPrefs: StudentNotificationPrefs = {
    examAlerts: rawPrefs.examAlerts ?? DEFAULT_PREFS.examAlerts,
    feeReminders: rawPrefs.feeReminders ?? DEFAULT_PREFS.feeReminders,
    attendanceUpdates: rawPrefs.attendanceUpdates ?? DEFAULT_PREFS.attendanceUpdates,
    libraryDueAlerts: rawPrefs.libraryDueAlerts ?? DEFAULT_PREFS.libraryDueAlerts,
    campusNotices: rawPrefs.campusNotices ?? DEFAULT_PREFS.campusNotices,
  };

  return (
    <StudentSettingsClient
      hasPassword={Boolean(user?.passwordHash && user.passwordHash.trim().length > 0)}
      initialPrefs={initialPrefs}
      apiEndpoint="/api/teacher/settings"
    />
  );
}
