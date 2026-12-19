# Lalima Leads Dashboard

Internal read-only course enquiry and marketing-attribution dashboard for **Lalima** (Python Core course).

This application is maintained in a separate repository from the public Lalima landing page and queries the existing MongoDB database using strictly read-only server-side aggregation pipelines.

---

## Tech Stack

- **Framework:** Next.js `16.5.3` (App Router, Node.js runtime APIs)
- **UI:** React `19.3.1`, TypeScript (strict mode), Tailwind CSS `3.4`
- **Database:** Native `mongodb` Node.js driver (`^7.10.1`), read-only queries only
- **Validation:** `zod` (`^4.6.7`)
- **Timezone Handling:** `date-fns` + `@date-fns/tz` (`Asia/Kolkata` / IST)
- **Icons:** `lucide-react`
- **Testing:** `vitest` + `mongodb-memory-server` (isolated synthetic fixtures)

---

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure environment variables in `.env.local` (ignored by Git):

   ```env
   MONGODB_URI=mongodb+srv://<readonly-user>:<password>@<cluster>.mongodb.net/<database-name>?retryWrites=true&w=majority
   ```

   - **Recommended database permissions:** Use a MongoDB user with **read-only (`read`)** permissions scoped strictly to the intended Lalima database.
   - **Database name resolution:**
     - Primary: extracted from the explicit database path in `MONGODB_URI`.
     - Optional fallback: if `MONGODB_URI` omits a database path, you may set the non-secret `MONGODB_DB_NAME=<database-name>` in `.env.local`.
     - Safety guard: if neither specifies a database name, or if `MONGODB_URI` and `MONGODB_DB_NAME` specify **different** databases, the server refuses to connect and returns HTTP `503` (`CONFIGURATION_ERROR`) rather than guessing.
   - Never commit `.env.local` or expose `MONGODB_URI` via `NEXT_PUBLIC_`.

3. Start the local development server (bound to `127.0.0.1`):

   ```bash
   npm run dev
   ```

4. Open `http://127.0.0.1:3000`.

---

## Scripts

```bash
npm run dev        # Start Next.js dev server on 127.0.0.1
npm run lint       # ESLint (--max-warnings 0)
npm run typecheck  # TypeScript strict check (tsc --noEmit)
npm test           # Run Vitest unit, CSV, validator, and MongoDB aggregation tests
npm run build      # Production build check
npm run start      # Start production server on 127.0.0.1
```

---

## Authentication Decision & Hosting Protection

- **Current phase:** Application login, signup, OTP, and role management are **intentionally deferred**. This version is intended for local internal use.
- **Centralized access boundary:** Every page load and API route passes through `evaluateDashboardAccess()` in `src/server/config/auth-guard.ts`. Future authentication/SSO should be integrated there.
- **Accidental hosted exposure guard:** While authentication is deferred, any hosted deployment (`VERCEL=1` or non-localhost production host) is **blocked by default (`403` on APIs and a restricted notice on `/`)**.
- **Before sharing any hosted deployment:** Configure approved hosting-level access protection (e.g., Vercel Authentication / SSO / Deployment Protection) covering the **entire application**, including `/`, `/api/dashboard/*`, `/api/dashboard/leads/[id]`, and `/api/dashboard/export`. A hidden URL or `noindex` metadata is **not** access protection. Only after hosting protection is active across all routes should `DASHBOARD_HOSTING_PROTECTION_CONFIRMED=true` be set as a server-side environment variable.
- Keep the dashboard on a dedicated Vercel project and a separate subdomain from the public Lalima landing website.

---

## Architecture Overview

See [DASHBOARD_CONTEXT.md](./DASHBOARD_CONTEXT.md) for collection relationships, timezone boundary math, unique lead counting, attribution classification, API contracts, CSV export safeguards, and verification status.
