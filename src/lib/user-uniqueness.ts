import type { PrismaClient, Role } from "@prisma/client";
import type { HostZone } from "./host";

type PrismaUserReader = Pick<PrismaClient, "user">;

export function normalizeEmail(raw: unknown): string {
  return String(raw ?? "").toLowerCase().trim();
}

/**
 * Normalizes Indian / international phone numbers for duplicate detection
 * (e.g. "+91 98765-43210", "09876543210", and "9876543210" all map to "9876543210").
 */
export function normalizePhone(raw: unknown): string | null {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length < 6) return null;
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export async function findSchoolContactConflict(
  db: PrismaUserReader,
  params: {
    schoolId: string | null;
    email?: string | null;
    phone?: string | null;
    excludeUserId?: string;
  }
): Promise<{ field: "EMAIL" | "PHONE"; user: { id: string; role: Role } } | null> {
  const cleanEmail = params.email ? normalizeEmail(params.email) : "";
  const cleanPhone = params.phone ? normalizePhone(params.phone) : null;

  const [emailHit, schoolPhoneUsers] = await Promise.all([
    cleanEmail
      ? db.user.findFirst({
          where: {
            schoolId: params.schoolId,
            email: cleanEmail,
            ...(params.excludeUserId ? { id: { not: params.excludeUserId } } : {}),
          },
          select: { id: true, role: true },
        })
      : Promise.resolve(null),
    cleanPhone
      ? db.user.findMany({
          where: {
            schoolId: params.schoolId,
            phone: { not: null },
            ...(params.excludeUserId ? { id: { not: params.excludeUserId } } : {}),
          },
          select: { id: true, role: true, phone: true },
        })
      : Promise.resolve([]),
  ]);

  if (emailHit) {
    return { field: "EMAIL", user: emailHit };
  }

  if (cleanPhone) {
    const phoneMatch = schoolPhoneUsers.find((u) => normalizePhone(u.phone) === cleanPhone);
    if (phoneMatch) {
      return { field: "PHONE", user: { id: phoneMatch.id, role: phoneMatch.role } };
    }
  }

  return null;
}

export async function loadSchoolContactSets(
  db: PrismaUserReader,
  schoolId: string
): Promise<{ emailSet: Set<string>; phoneSet: Set<string> }> {
  const users = await db.user.findMany({
    where: { schoolId },
    select: { email: true, phone: true },
  });
  const emailSet = new Set<string>();
  const phoneSet = new Set<string>();
  for (const u of users) {
    if (u.email) emailSet.add(normalizeEmail(u.email));
    const normPhone = normalizePhone(u.phone);
    if (normPhone) phoneSet.add(normPhone);
  }
  return { emailSet, phoneSet };
}

export function buildAuthUserWhere(
  email: string,
  opts: { zone?: HostZone | string | null; tenantSlug?: string | null }
) {
  const cleanEmail = normalizeEmail(email);
  if (opts.zone === "PLATFORM_ADMIN") {
    return { email: cleanEmail, role: "SUPER_ADMIN" as Role, schoolId: null };
  }
  if (opts.tenantSlug) {
    return { email: cleanEmail, school: { slug: opts.tenantSlug } };
  }
  return { email: cleanEmail };
}
