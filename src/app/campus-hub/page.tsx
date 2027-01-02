import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { Calendar, MapPin, Sparkles } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { buildSubdomainUrl, getAppDomain, getRequestHost, getRequestProto } from "@/lib/host";
import { getCachedPlatformBranding } from "@/lib/tenant-cache";
import { buildPublicMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPublicMetadata({
  title: "Campus Events & Fests Hub | CampusCore",
  description:
    "Browse upcoming academic events, cultural fests, and campus seminars hosted by schools and colleges powered by CampusCore.",
  path: "/campus-hub",
});

const FALLBACK_EVENTS = [
  {
    id: "f1",
    title: "Annual Inter-Campus Tech & Innovation Summit",
    eventDate: new Date(Date.now() + 10 * 86400000).toISOString(),
    venue: "Main Auditorium",
    category: "EVENT",
    schoolName: "Apex Institute of Technology",
    city: "Bengaluru",
  },
  {
    id: "f2",
    title: "National Science & Robotics Exhibition",
    eventDate: new Date(Date.now() + 18 * 86400000).toISOString(),
    venue: "Sunrise Innovation Hall",
    category: "EVENT",
    schoolName: "Sunrise Public School",
    city: "New Delhi",
  },
];

export default async function PublicCampusHubPage() {
  const hdrs = await headers();
  const host = getRequestHost(hdrs);
  const [events, platformBrand] = await Promise.all([
    prisma.campusEvent.findMany({
      where: { eventDate: { gte: new Date() } },
      include: { school: { select: { name: true, city: true } } },
      orderBy: { eventDate: "asc" },
      take: 18,
    }),
    getCachedPlatformBranding(),
  ]);

  const displayEvents =
    events.length > 0
      ? events.map((e) => ({
          id: e.id,
          title: e.title,
          eventDate: e.eventDate.toISOString(),
          venue: e.venue,
          category: e.category,
          schoolName: e.school.name,
          city: e.school.city ?? "India",
        }))
      : FALLBACK_EVENTS;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-bold text-slate-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={platformBrand.logoUrl || "/images/campuscore-logo.svg"}
              alt="CampusCore Logo"
              className="h-8 w-8 rounded-full object-contain bg-white p-0.5 border border-slate-200"
            />
            <span>CampusCore <span className="text-red-600">Hub</span></span>
          </Link>
          <div className="flex gap-4 text-xs font-semibold text-slate-600">
            <a href={`${getRequestProto(hdrs, host)}://${getAppDomain()}/book-demo`} className="hover:text-slate-900">Book Free Demo</a>
            <a href={buildSubdomainUrl("jobs", "/", host)} className="hover:text-slate-900">Careers</a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-8">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200">
            <Sparkles className="h-3.5 w-3.5" /> Public Campus Network
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-slate-900">Upcoming Campus Events &amp; Fests</h1>
          <p className="mt-2 text-sm text-slate-600">
            Live academic events, cultural fests, and seminars across institutions powered by CampusCore.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {displayEvents.map((ev) => (
            <div key={ev.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 font-semibold text-red-700">
                    {ev.category}
                  </span>
                  <span className="text-slate-500">{ev.city}</span>
                </div>
                <h2 className="mt-3 text-base font-bold text-slate-900">{ev.title}</h2>
                <p className="mt-1 text-xs font-medium text-indigo-600">{ev.schoolName}</p>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {new Date(ev.eventDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {ev.venue}</span>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
