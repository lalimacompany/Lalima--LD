import "server-only";

export interface DashboardAccessResult {
  allowed: boolean;
  reason?: "HOSTED_PROTECTION_REQUIRED";
}

function isLocalHostHeader(host: string | null | undefined): boolean {
  if (!host) return true;
  const normalized = host.trim().toLowerCase();
  const hostname = normalized.startsWith("[")
    ? normalized.slice(1, normalized.indexOf("]"))
    : normalized.split(":")[0];
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

/**
 * Centralized access-control boundary for the Lalima Leads Dashboard.
 *
 * Authentication is intentionally deferred for the local-first phase.
 * Future application-level authentication/authorization (SSO, session verification,
 * or role checks) should be plugged in here so every page render, API route, lead detail
 * request, and CSV export is protected uniformly.
 *
 * Safety guard: While application auth is deferred, refuse accidental unrestricted
 * hosted access (e.g., Vercel or non-localhost production deployments) unless
 * hosting-level protection covering the entire app and `/api/*` has been explicitly
 * confirmed via the server-side `DASHBOARD_HOSTING_PROTECTION_CONFIRMED=true` variable.
 */
export function evaluateDashboardAccess(hostHeader?: string | null): DashboardAccessResult {
  const isVercel = process.env.VERCEL === "1";
  const isHostedProduction =
    process.env.NODE_ENV === "production" && !isLocalHostHeader(hostHeader);

  if (isVercel || isHostedProduction) {
    if (process.env.DASHBOARD_HOSTING_PROTECTION_CONFIRMED === "true") {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: "HOSTED_PROTECTION_REQUIRED",
    };
  }

  return { allowed: true };
}
