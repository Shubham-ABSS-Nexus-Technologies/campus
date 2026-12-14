import { redirect } from "next/navigation";
import { Bus, Phone, MapPin, ShieldCheck, Clock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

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

  const assigned = student?.transport;
  const route =
    assigned?.route ??
    (await prisma.busRoute.findFirst({
      where: { schoolId, isActive: true },
      orderBy: { createdAt: "asc" },
    }));

  const stops: RouteStop[] = Array.isArray(route?.stops)
    ? (route.stops as unknown as RouteStop[])
    : [
        { name: "Sector 18 Metro Gate", pickupTime: "07:25 AM", dropTime: "02:35 PM" },
        { name: assigned?.stopName ?? "Dwarka Sector 12 Chowk", pickupTime: assigned?.pickupTime ?? "07:40 AM", dropTime: "02:20 PM" },
        { name: "Campus Main Gate", pickupTime: "08:05 AM", dropTime: "02:00 PM" },
      ];

  const myStopName = assigned?.stopName ?? stops[1]?.name ?? stops[0]?.name;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Transport &amp; Bus Route</h1>
        <p className="text-sm text-slate-500">
          Assigned vehicle, driver contact, pickup/drop timings, and stop-by-stop route timeline.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bus className="h-5 w-5 text-red-600" />
              Vehicle &amp; Route Overview
            </CardTitle>
            <Badge variant={route?.tripStatus === "IN_TRANSIT" ? "success" : "outline"}>
              {route?.tripStatus ?? "ON_SCHEDULE"}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Route Name</span><span className="font-semibold">{route?.routeName ?? "Route R-04"}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Vehicle Reg No.</span><span className="font-mono font-semibold">{route?.vehicleNumber ?? "DL-1PC-4410"}</span></div>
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
            <div className="flex justify-between"><span className="text-slate-500">Driver Name</span><span className="font-semibold">{route?.driverName ?? "Ramesh Kumar"}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Driver Phone</span><span className="font-medium">{route?.driverPhone ?? "+91-9811002233"}</span></div>
            <a
              href={`tel:${route?.driverPhone ?? "+919811002233"}`}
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
              <p className="text-base font-bold text-slate-900">{myStopName}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
              <Clock className="h-3.5 w-3.5 text-red-600" /> Morning Pickup: {assigned?.pickupTime ?? "07:40 AM"}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Stop-by-Stop Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>Route Stop Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative space-y-4 pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
            {stops.map((st) => {
              const isMine = st.name === myStopName;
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
    </div>
  );
}
