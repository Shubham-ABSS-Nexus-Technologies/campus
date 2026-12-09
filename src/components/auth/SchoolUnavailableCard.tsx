import Link from "next/link";
import { AlertTriangle, Building2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/primitives";
import { getAppDomain } from "@/lib/host";

export function SchoolUnavailableCard({
  slug,
  suspended,
}: {
  slug: string | null;
  suspended: boolean;
}) {
  const domain = getAppDomain();
  const rootUrl =
    domain === "localhost" ? "http://localhost:3000" : `https://${domain}`;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-4">
      <div className="w-full max-w-md">
        <Card className="border-slate-800 bg-white/95 backdrop-blur">
          <CardContent className="p-8 text-center space-y-4">
            <div
              className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
                suspended ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
              }`}
            >
              {suspended ? (
                <AlertTriangle className="h-7 w-7" />
              ) : (
                <Building2 className="h-7 w-7" />
              )}
            </div>

            <h1 className="text-xl font-bold text-slate-900">
              {suspended ? "School Portal Suspended" : "School Portal Not Found"}
            </h1>

            <p className="text-sm text-slate-600">
              {suspended ? (
                <>
                  The portal for <span className="font-semibold">{slug}</span> is currently
                  suspended. Please contact CampusCore support or your school administrator.
                </>
              ) : (
                <>
                  We couldn&apos;t find an active school registered at{" "}
                  <span className="font-semibold">{slug ?? "this subdomain"}</span>. Double-check
                  your school portal URL.
                </>
              )}
            </p>

            <div className="pt-2 flex flex-col gap-2">
              <a
                href={`${rootUrl}/login`}
                className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                Find Your School Portal
              </a>
              <Link
                href={rootUrl}
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Go to CampusCore Home
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
