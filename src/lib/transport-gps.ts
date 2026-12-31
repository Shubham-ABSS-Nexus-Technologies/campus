import { Role } from "@prisma/client";
import type { SessionPayload } from "./jwt";
import { hasBranchScopedPermission, ORG_LEADERSHIP_ROLE_CODES } from "./branch-access";

export interface BusRouteLike {
  id: string;
  routeName: string;
  vehicleNumber?: string | null;
  driverName?: string | null;
  driverPhone?: string | null;
  latitude: unknown;
  longitude: unknown;
  speed: number | null;
  currentStop: string | null;
  tripStatus: string;
  gpsUpdatedAt: Date | null;
  createdAt: Date;
}

export interface RiderBusRouteProjection {
  id: string;
  routeName: string;
  latitude: unknown;
  longitude: unknown;
  speed: number | null;
  currentStop: string | null;
  tripStatus: string;
  updatedAt: Date;
}

function sessionHasTransportPermission(session: SessionPayload, permissionKey: string): boolean {
  if (session.role === Role.SUPER_ADMIN) return true;
  const homeSchoolId = session.homeSchoolId ?? session.schoolId;
  const isCrossBranch = Boolean(homeSchoolId && session.schoolId && session.schoolId !== homeSchoolId);
  if (isCrossBranch) {
    return hasBranchScopedPermission(session, session.schoolId, permissionKey).ok;
  }
  if (
    session.role === Role.SCHOOL_ADMIN &&
    (!session.activeRoleCode || !ORG_LEADERSHIP_ROLE_CODES.has(session.activeRoleCode))
  ) {
    return true;
  }
  return session.activePermissions?.includes(permissionKey) ?? false;
}

export function canViewFullGpsRoutes(session: SessionPayload): boolean {
  return (
    session.role === Role.SCHOOL_ADMIN ||
    session.role === Role.GATEKEEPER ||
    sessionHasTransportPermission(session, "transport.manage") ||
    sessionHasTransportPermission(session, "transport.drive")
  );
}

/**
 * Strips driver PII (driverName, driverPhone, vehicleNumber) for PARENT/STUDENT riders.
 */
export function projectBusRouteForRider(route: BusRouteLike): RiderBusRouteProjection {
  return {
    id: route.id,
    routeName: route.routeName,
    latitude: route.latitude,
    longitude: route.longitude,
    speed: route.speed,
    currentStop: route.currentStop,
    tripStatus: route.tripStatus,
    updatedAt: route.gpsUpdatedAt ?? route.createdAt,
  };
}
