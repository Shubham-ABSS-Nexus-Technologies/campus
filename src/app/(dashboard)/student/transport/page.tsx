import Link from "next/link";
import { redirect } from "next/navigation";
import { Bus, Phone, MapPin, ShieldCheck, Clock, Building2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";

interface RouteStop {
  name: string;
  pickupTime: string;
  dropTime: string;
}

export default async function StudentTransportPage() {
  const { schoolId, student, flags } = await getStudentContext();
  if (!flags.hasTransport) {
    redirect("/student");
  }

  const isHostelResident = (student?.hostelAllocations?.length ?? 0) > 0;
  const assigned = student?.transport;

  if (isHostelResident) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Transport &amp; Bus Route</h1>
          <p className="text-sm text-slate-500">Campus bus allocation &amp; transport fee status.</p>
        </div>
        <Card className="border-amber-200 bg-amber-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-900">
              <Building2 className="h-5 w-5 text-amber-600" />
              Hostel Resident — School Transport Not Applicable
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-amber-800">
            <p>
              Aap Hostel Resident hain ({student?.hostelAllocations[0]?.room.blockName} #{student?.hostelAllocations[0]?.room.roomNumber}), isliye aapko School Bus Transport aur Transport Fee nahi lagti.
            </p>
            <Link
              href="/student/hostel"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Open My Hostel &amp; Gate Pass →
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!assigned) {
    const availableRoutes = await prisma.busRoute.findMany({
      where: { schoolId, isActive: true },
      orderBy: { routeName: "asc" },
    });

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Transport &amp; Bus Route</h1>
          <p className="text-sm text-slate-500">No school bus pass assigned to your profile yet.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bus className="h-5 w-5 text-red-600" />
              Available School Bus Routes ({availableRoutes.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {availableRoutes.length > 0 ? (
              availableRoutes.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-sm">
                  <div>
                    <p className="font-bold text-slate-900">{r.routeName} · {r.vehicleNumber}</p>
                    <p className="text-xs text-slate-500">Driver: {r.driverName} ({r.driverPhone})</p>
                  </div>
                  <Badge variant="outline">{formatCurrencyINR(Number(r.monthlyFee))}/month</Badge>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No active bus routes configured yet. Contact the Transport Desk / Admin Office.</p>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  const route = assigned.route;
  const effectiveMonthlyFee = Number(assigned.monthlyFee ?? route.monthlyFee ?? 0);
  const stops: RouteStop[] = Array.isArray(route.stops)
    ? (route.stops as unknown as RouteStop[])
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Transport &amp; Bus Route</h1>
        <p className="text-sm text-slate-500">
          Assigned vehicle, driver contact, pickup/drop timings, and monthly transport fee.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bus className="h-5 w-5 text-red-600" />
              Vehicle &amp; Route Overview
            </CardTitle>
            <Badge variant={route.tripStatus === "IN_TRANSIT" ? "success" : "outline"}>
              {route.tripStatus}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Route Name</span><span className="font-semibold">{route.routeName}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Vehicle Reg No.</span><span className="font-mono font-semibold">{route.vehicleNumber}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Monthly Transport Fee</span><span className="font-bold text-slate-900">{formatCurrencyINR(effectiveMonthlyFee)}/mo</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Transport Pass</span><Badge variant="success">ACTIVE</Badge></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-red-600" />
              Driver &amp; Safety Contact
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Driver Name</span><span className="font-semibold">{route.driverName}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Driver Phone</span><span className="font-medium">{route.driverPhone}</span></div>
            <a
              href={`tel:${route.driverPhone}`}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
            >
              <Phone className="h-3.5 w-3.5" /> Call Driver
            </a>
          </CardContent>
        </Card>
      </div>

      {/* Highlighted Student Stop */}
      <Card className="border-red-200 bg-red-50/50">
        <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-600 text-white">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-red-700">Your Assigned Stop</p>
              <p className="text-base font-bold text-slate-900">{assigned.stopName}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
              <Clock className="h-3.5 w-3.5 text-red-600" /> Morning Pickup: {assigned.pickupTime}
            </span>
          </div>
        </CardContent>
      </Card>

      {stops.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Route Stop Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative space-y-4 pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {stops.map((st) => {
                const isMine = st.name === assigned.stopName;
                return (
                  <div key={st.name} className="relative flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <span
                      className={`absolute -left-5 h-3 w-3 rounded-full border-2 border-white ${
                        isMine ? "bg-red-600 ring-2 ring-red-200" : "bg-slate-400"
                      }`}
                    />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {st.name} {isMine && <Badge variant="default" className="ml-2">My Stop</Badge>}
                      </p>
                    </div>
                    <div className="flex gap-4 text-xs text-slate-600">
                      <span>Pickup: <strong>{st.pickupTime}</strong></span>
                      <span>Drop: <strong>{st.dropTime}</strong></span>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
