# Lalima Leads Dashboard — Client Context & Technical Specification

> Client-specific operational reference for **Lalima** only. Never reuse another client's database, branding, credentials, repositories, or assumptions.

---

## 1. Project Metadata

| Field | Value |
|---|---|
| Client | Lalima |
| Dashboard Name | Lalima Leads Dashboard |
| Course | Python Core (`python-core`) |
| Local Project Path | `/Users/Ishant/Downloads/Dev-Clapingo/Lalima Lead Dashboard` |
| Dashboard Repository | `https://github.com/lalimacompany/Lalima--LD.git` |
| Primary / Feature Branches | `main`, `feat/lalima-leads-dashboard` (separate repo from landing page) |
| Reference Landing Page (read-only) | `/Users/Ishant/Downloads/Dev-Clapingo/Lalima main` (`https://github.com/lalimacompany/Lalima-Main-Website`) |
| Framework | Next.js `16.5.3` (App Router), React `19.3.1`, TypeScript `5.7.3` |
| Business Timezone | `Asia/Kolkata` (IST, UTC+05:30) |
| Default Date Period | `Today` |
| Required Secret Env Var | `MONGODB_URI` (server-only, configured in `.env.local`) |
| Optional Non-Secret Env Var | `MONGODB_DB_NAME` (only if `MONGODB_URI` lacks an explicit DB path; mismatch triggers `503`) |
| Database Mode | Strictly **read-only** (no writes, collection creation, or index creation) |
| Authentication Status | Intentionally deferred (local-first; centralized guard in `src/server/config/auth-guard.ts`) |

---

## 2. MongoDB Collections & Relationships

Verified against the Lalima landing-page backend models (`User.ts`, `Enquiry.ts`, `UtmCampaign.ts`, `enquiry.repository.ts`):

```text
users._id
  ├── enquiries.userId          (1:N — returning users submit multiple enquiries)
  └── utm_campaigns.userId      (1:N — campaign records per attributed enquiry)

enquiries._id
  └── utm_campaigns.enquiryId   (1:0..1 unique — direct enquiries have no campaign doc)
```

- **Collections read:** `users`, `enquiries`, `utm_campaigns`.
- **Ignored collections:** `rate_limits` and any unrelated infrastructure collections.
- **Excluded / never exposed fields:** `requestFingerprint`, `idempotencyKey`, internal MongoDB `_id` values as user-facing IDs, database credentials, IP addresses, user agents, and raw database errors.
- **No status field:** Lalima's models contain no lead status field; no status column or status filter is invented.

### Recommended Existing & Optional Indexes (Read-Only Note)
The landing-page backend already defines `{ email: 1 }` (unique) and `{ createdAt: -1 }` on `users`, `{ userId: 1, createdAt: -1 }` and `{ createdAt: -1 }` on `enquiries`, and `{ enquiryId: 1 }` (unique) and `{ userId: 1, createdAt: -1 }` on `utm_campaigns`. This dashboard never creates, alters, or deletes indexes. If enquiry volume grows large later, an administrator may consider adding a compound `{ enquiryId: 1, userId: 1 }` index on `utm_campaigns` (already covered effectively by unique `enquiryId`) and `{ createdAt: -1, city: 1 }` on `enquiries` via the backend project.

---

## 3. Date & Timezone Calculations (`Asia/Kolkata`)

All metrics, table rows, filter options, lead history scopes, and CSV exports share `src/server/utils/dateRange.ts`:

- **Today:** `[00:00:00.000 IST of today, 00:00:00.000 IST of tomorrow)` converted to UTC.
- **Last 7 Days:** `[00:00:00.000 IST of (today - 6 days), 00:00:00.000 IST of tomorrow)` converted to UTC (7 full local calendar days including today).
- **Custom Range:** Strict `YYYY-MM-DD` validation rejecting non-existent dates (e.g., `2026-02-30`), missing start/end boundaries, and reversed ranges (`startDate > endDate`), converted to `[startDate 00:00:00 IST, (endDate + 1 day) 00:00:00 IST)` in UTC.

---

## 4. Lead Counting, Attribution, Search & Filtering Logic

All dashboard endpoints share `src/server/utils/aggregation.ts` so **Summary Cards, Lead Table, and CSV Export always agree**:

1. **Activity basis:** Queries start on `enquiries.createdAt` within `[startUtc, endUtc)` so returning users who registered months ago still appear when they submit a new enquiry today.
2. **Per-enquiry campaign join:** `$lookup` joins `utm_campaigns` matching **both** `enquiryId == enquiry._id` and `userId == enquiry.userId` with `$limit: 1`. Direct enquiries without a campaign doc are always preserved.
3. **Contact snapshot & fallback:** Uses the latest matching enquiry snapshot (`nameSnapshot`, `emailSnapshot`, `phoneSnapshot`, `city`) with safe fallback to canonical `users` fields when historical snapshot values are missing or non-string.
4. **Type-safe string handling:** Every string field checks `{ $eq: [{ $type: <field> }, "string"] }` before `$trim` so malformed legacy BSON types never crash queries or get stringified.
5. **Grouping (one row per unique user):** Matching enquiries are sorted `{ createdAt: -1, _id: -1 }` and grouped by `userId` with zero unbounded arrays.
6. **Summary cards:**
   - **Unique Leads:** Distinct matching `userId` count.
   - **Total Enquiries:** Total matching enquiry submissions across those users.
   - **Attributed Leads:** Distinct matching users with at least one matching enquiry containing a non-empty approved UTM field (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`).
   - **Direct Leads (`Direct / Unattributed`):** Distinct matching users with zero attributed enquiries in the filtered result. Invariant: `Attributed Leads + Direct Leads = Unique Leads`.
   - **Top Source:** Most frequent non-empty `utm_source` across **all matching enquiries** (not only each lead's latest enquiry), with alphabetical tie-breaker.
7. **Latest-direct + earlier-attributed representation:** If a lead's latest enquiry is direct while an earlier matching enquiry had UTM attribution, the table displays `Direct / Unattributed` + a `+ Earlier UTM` badge in Source and `—` in Campaign (never attaching an earlier campaign to a direct enquiry). Expanding Details shows every enquiry with its own exact attribution.
8. **Search & filters:** 350ms debounced search across name, email, phone (supports formatted and digits-only matching), and city with escaped regex literals. Filter dropdowns are populated strictly from bounded (`$limit: 200`) database values. The Course filter appears only if more than one genuine `courseId` exists.

---

## 5. Backend API Routes (Read-Only, Node.js Runtime, `Cache-Control: private, no-store`)

All routes use validated `POST` JSON bodies so personal search queries and filters do not appear in URLs or server access logs (other methods return `405`).

- `POST /api/dashboard/stats` — Summary cards for active period and filters.
- `POST /api/dashboard/leads` — Paginated unique leads (`limit`: `10 | 25 | 50 | 100`, default `25`; `sort`: `latest | oldest`).
- `POST /api/dashboard/leads/[id]` — Individual lead profile and paginated chronological enquiry history (`historyScope`: `matching` default or `all`).
- `POST /api/dashboard/filters` — Bounded distinct filter options for the active date range.
- `POST /api/dashboard/export` — Server-side CSV export matching active filters and sorting.

---

## 6. CSV Export Limits & Safeguards

- **Row cap:** Maximum **1,000 unique lead rows** per export (`X-Export-Row-Count`, `X-Export-Total-Matching`, `X-Export-Truncated`, `X-Export-Limit`). When total matching leads exceed 1,000, the UI displays an explicit truncation warning.
- **Columns (16):** Serial Number, Full Name, Email, Phone, City, Course, Latest Enquiry Message, Matching Enquiry Count, First Registration Date, Last Enquiry Date, UTM Source, UTM Medium, UTM Campaign, UTM Content, UTM Term, Landing Route.
- **Security & compatibility:** UTF-8 BOM (`0xEF 0xBB 0xBF`), RFC 4180 quoting/escaping, spreadsheet formula injection neutralization (including after leading whitespace/tabs/CR), safe text preservation for phone numbers, no permanent server-side file storage, and no internal IDs/fingerprints/secrets.

---

## 7. Access Control & Security Decisions

- Authentication is intentionally deferred in this phase. Per explicit owner confirmation on 19 Dec 2026, the hosted-access restriction in `src/server/config/auth-guard.ts` was removed so the hosted Vercel deployment is accessible without login; this temporary open-access risk is explicitly recorded here.
- `evaluateDashboardAccess()` remains wired into `/` and every `/api/dashboard/*` route as the centralized integration point for future authentication/authorization.
- Root metadata sets `robots: { index: false, follow: false }` and APIs emit `X-Robots-Tag: noindex, nofollow`.
- Recommended follow-up: enable Vercel Deployment Protection or application authentication before broad production sharing, and use a read-only MongoDB user scoped only to the target Lalima database.

---

## 8. Verification & Known Blockers

- **Automated tests (`npm test`):** 4 test files, 21 tests passing (IST midnight boundaries, CSV formula/BOM/phone safety, strict Zod & DB config validation, hosted guard, and real MongoDB aggregation pipelines covering all 10 required synthetic scenarios + all 5 API routes).
- **Live HTTP API verification (synthetic data):** Passed across `/`, `/api/dashboard/stats`, `/api/dashboard/leads`, `/api/dashboard/leads/[id]`, `/api/dashboard/filters`, `/api/dashboard/export`, and invalid input / method rejection tests.
- **Live Read-Only MongoDB Verification (verified 19 Dec 2026):**
  - Target database verified: `lalima_leads` (resolved via `MONGODB_DB_NAME`).
  - Expected collections present: `users`, `enquiries`, `utm_campaigns` (plus 1 ignored collection).
  - Aggregate counts: `users: 1`, `enquiries: 1`, `utm_campaigns: 0` (1 valid user-linked direct enquiry for `python-core`).
  - All BSON field types (`objectId`, `date`, `string`) and all 13 collection indexes match the landing-page models.
  - Atlas cold connect measured at ~7.0s (warm ping ~111–285ms); connection timeout tuned to 10s for reliable Atlas cold starts.
  - Security recommendation: replace the current `atlasAdmin` database user with a dedicated **read-only** MongoDB user scoped to the target Lalima database before sharing or deploying.
- **Pending manual prerequisites:**
  1. Automated Chrome browser verification & desktop/mobile screenshots blocked on macOS by `EPERM` when reading Chrome's `DevToolsActivePort` (requires macOS Files & Folders access for Google Chrome, or manual browser verification by the user).
