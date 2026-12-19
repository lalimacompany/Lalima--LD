import { headers } from "next/headers";
import { evaluateDashboardAccess } from "@/server/config/auth-guard";
import DashboardClient from "@/components/dashboard/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const requestHeaders = await headers();
  const access = evaluateDashboardAccess(requestHeaders.get("host"));

  if (!access.allowed) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <section
          aria-labelledby="access-protection-heading"
          className="w-full max-w-lg rounded-2xl bg-df-card border-2 border-df-dark p-6 sm:p-8 shadow-brutal"
        >
          <p className="inline-flex items-center px-2.5 py-1 rounded-md bg-df-yellow-light border border-df-dark font-mono text-xs font-semibold text-df-dark mb-4">
            HOSTING PROTECTION REQUIRED
          </p>
          <h1
            id="access-protection-heading"
            className="font-display text-2xl font-bold text-df-dark mb-3"
          >
            Lalima Leads Dashboard is Restricted
          </h1>
          <p className="text-sm text-df-gray leading-relaxed">
            Application authentication is deferred in this phase. To prevent unrestricted public
            exposure of lead information, hosted access remains disabled until approved
            hosting-level access protection covers this application and all API routes.
          </p>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <DashboardClient />
    </div>
  );
}
