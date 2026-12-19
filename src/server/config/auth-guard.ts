import "server-only";

export interface DashboardAccessResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Centralized access-control boundary for the Lalima Leads Dashboard.
 *
 * Authentication is intentionally deferred in this phase, and the hosted
 * restriction has been explicitly removed per project owner instruction so
 * the hosted Vercel deployment is accessible without login for now.
 *
 * IMPORTANT: Future application-level authentication/authorization (SSO,
 * session verification, or role checks) should be integrated here so `/`,
 * `/api/dashboard/*`, `/api/dashboard/leads/[id]`, and `/api/dashboard/export`
 * are protected uniformly from a single place.
 */
export function evaluateDashboardAccess(_hostHeader?: string | null): DashboardAccessResult {
  void _hostHeader;
  return { allowed: true };
}
