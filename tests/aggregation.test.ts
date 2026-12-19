import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Db, MongoClient, ObjectId } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { LeadsRepository } from "@/server/repositories/leads.repository";
import { resolveDateRange } from "@/server/utils/dateRange";
import { buildLeadsCsv } from "@/server/utils/csv";
import { closeDatabaseConnection } from "@/server/config/db";
import { POST as statsPost, GET as statsGet } from "@/app/api/dashboard/stats/route";
import { POST as leadsPost } from "@/app/api/dashboard/leads/route";
import { POST as detailPost } from "@/app/api/dashboard/leads/[id]/route";
import { POST as filtersPost } from "@/app/api/dashboard/filters/route";
import { POST as exportPost } from "@/app/api/dashboard/export/route";

/**
 * Deterministic end-to-end MongoDB aggregation & API test suite covering all 10 required scenarios:
 *  1. One user with one enquiry (attributed)
 *  2. One user with multiple enquiries (both attributed across different campaigns)
 *  3. Returning user registered months outside the selected period submitting today
 *  4. Enquiry with UTM attribution
 *  5. Direct enquiry (no utm_campaigns doc)
 *  6. User with BOTH direct and attributed enquiries (latest is direct, earlier is attributed)
 *  7. Multiple campaigns for one user (no join multiplication, Top Source counts ALL matching enquiries)
 *  8. Missing historical phone/city values on enquiry (falls back cleanly to canonical users doc)
 *  9. Malformed legacy field types (non-string city/phone/utm_source — never breaks $trim)
 * 10. Enquiries right before & right after midnight in Asia/Kolkata (IST)
 */
describe("MongoDB aggregation pipelines & API routes (synthetic fixtures)", () => {
  let mongod: MongoMemoryServer;
  let client: MongoClient;
  let db: Db;
  let repo: LeadsRepository;

  // Fixed "now" = 2026-12-19 15:00:00 IST (2026-12-19T09:30:00.000Z)
  const FIXED_NOW = new Date("2026-12-19T09:30:00.000Z");

  // Deterministic ObjectIds
  const u1SingleAttr = new ObjectId("650000000000000000000001");
  const u2MultiCampaign = new ObjectId("650000000000000000000002");
  const u3ReturningOldUser = new ObjectId("650000000000000000000003");
  const u4DirectOnly = new ObjectId("650000000000000000000004");
  const u5LatestDirectEarlierAttr = new ObjectId("650000000000000000000005");
  const u6MissingSnapshotFallback = new ObjectId("650000000000000000000006");
  const u7MalformedLegacy = new ObjectId("650000000000000000000007");
  const u8BeforeMidnightIst = new ObjectId("650000000000000000000008");

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    const baseUri = mongod.getUri();
    const dbName = "lalima_synthetic_test";
    const fullUri = `${baseUri}${dbName}`;

    client = new MongoClient(fullUri);
    await client.connect();
    db = client.db(dbName);
    repo = new LeadsRepository(db);

    // Seed isolated synthetic fixtures (zero real customer data)
    await db.collection("users").insertMany([
      {
        _id: u1SingleAttr,
        name: "Ananya Verma",
        email: "ananya.verma@synthetic.test",
        phone: "+91 98111-22334",
        city: "Bengaluru",
        createdAt: new Date("2026-12-19T04:00:00.000Z"), // 09:30 IST
        updatedAt: new Date("2026-12-19T04:00:00.000Z"),
      },
      {
        _id: u2MultiCampaign,
        name: "Rohan Kulkarni",
        email: "rohan.kulkarni@synthetic.test",
        phone: "+91 98222-33445",
        city: "Pune",
        createdAt: new Date("2026-12-18T19:00:00.000Z"), // 00:30 IST Dec 19
        updatedAt: new Date("2026-12-18T19:00:00.000Z"),
      },
      {
        // Scenario 3: Registered 4 months ago, submits a new enquiry today!
        _id: u3ReturningOldUser,
        name: "Meera Joshi (Old Name)",
        email: "meera.joshi@synthetic.test",
        phone: "+91 98333-44556",
        city: "Delhi NCR",
        createdAt: new Date("2026-08-10T06:00:00.000Z"),
        updatedAt: new Date("2026-08-10T06:00:00.000Z"),
      },
      {
        // Scenario 5: Pure direct lead
        _id: u4DirectOnly,
        name: "Kabir Menon",
        email: "kabir.menon@synthetic.test",
        phone: "9844455667",
        city: "Mumbai",
        createdAt: new Date("2026-12-19T05:00:00.000Z"),
        updatedAt: new Date("2026-12-19T05:00:00.000Z"),
      },
      {
        // Scenario 6: Earlier enquiry attributed (instagram), latest enquiry today is direct
        _id: u5LatestDirectEarlierAttr,
        name: "Priya Deshmukh",
        email: "priya.deshmukh@synthetic.test",
        phone: "+91 98555-66778",
        city: "Hyderabad",
        createdAt: new Date("2026-12-19T02:00:00.000Z"),
        updatedAt: new Date("2026-12-19T02:00:00.000Z"),
      },
      {
        // Scenario 8: Canonical user has phone & city, enquiry snapshot omitted them
        _id: u6MissingSnapshotFallback,
        name: "Siddharth Rao",
        email: "siddharth.rao@synthetic.test",
        phone: "+91 98666-77889",
        city: "Chennai",
        createdAt: new Date("2026-12-19T06:00:00.000Z"),
        updatedAt: new Date("2026-12-19T06:00:00.000Z"),
      },
      {
        // Scenario 9: Malformed legacy non-string fields on enquiry & campaign
        _id: u7MalformedLegacy,
        name: "Neha Kapoor",
        email: "neha.kapoor@synthetic.test",
        phone: "+91 98777-88990",
        city: "Jaipur",
        createdAt: new Date("2026-12-19T07:00:00.000Z"),
        updatedAt: new Date("2026-12-19T07:00:00.000Z"),
      },
      {
        // Scenario 10: Submitted 2026-12-18 23:59:30 IST (18:29:30Z) — yesterday in IST!
        _id: u8BeforeMidnightIst,
        name: "Vikram Bhatia",
        email: "vikram.bhatia@synthetic.test",
        phone: "+91 98888-99001",
        city: "Kolkata",
        createdAt: new Date("2026-12-18T18:29:30.000Z"),
        updatedAt: new Date("2026-12-18T18:29:30.000Z"),
      },
    ]);

    const e1 = new ObjectId();
    const e2a = new ObjectId();
    const e2b = new ObjectId();
    const e3Old = new ObjectId();
    const e3Today = new ObjectId();
    const e4Direct = new ObjectId();
    const e5EarlierAttr = new ObjectId();
    const e5LatestDirect = new ObjectId();
    const e6Fallback = new ObjectId();
    const e7Malformed = new ObjectId();
    const e8YesterdayIst = new ObjectId();

    await db.collection("enquiries").insertMany([
      {
        _id: e1,
        userId: u1SingleAttr,
        courseId: "python-core",
        nameSnapshot: "Ananya Verma",
        emailSnapshot: "ananya.verma@synthetic.test",
        phoneSnapshot: "+91 98111-22334",
        city: "Bengaluru",
        message: "Interested in weekend Python batch.",
        route: "/",
        idempotencyKey: "k-1",
        requestFingerprint: "fp-secret-1",
        createdAt: new Date("2026-12-19T04:00:00.000Z"), // 09:30 IST
        updatedAt: new Date("2026-12-19T04:00:00.000Z"),
      },
      // Scenario 2 & 7: User 2 submits 2 enquiries today with 2 different campaigns (google -> linkedin)
      // Also Scenario 10: e2a is at 00:00:30 IST on Dec 19 (2026-12-18T18:30:30Z) — MUST be in Today!
      {
        _id: e2a,
        userId: u2MultiCampaign,
        courseId: "python-core",
        nameSnapshot: "Rohan Kulkarni",
        emailSnapshot: "rohan.kulkarni@synthetic.test",
        phoneSnapshot: "+91 98222-33445",
        city: "Pune",
        message: "First enquiry from Instagram campaign.",
        route: "/",
        idempotencyKey: "k-2a",
        requestFingerprint: "fp-secret-2a",
        createdAt: new Date("2026-12-18T18:30:30.000Z"), // 00:00:30 IST Dec 19
        updatedAt: new Date("2026-12-18T18:30:30.000Z"),
      },
      {
        _id: e2b,
        userId: u2MultiCampaign,
        courseId: "python-core",
        nameSnapshot: "Rohan K.",
        emailSnapshot: "rohan.kulkarni@synthetic.test",
        phoneSnapshot: "+91 98222-33445",
        city: "Pune",
        message: "Second enquiry from Google search.",
        route: "/",
        idempotencyKey: "k-2b",
        requestFingerprint: "fp-secret-2b",
        createdAt: new Date("2026-12-19T08:00:00.000Z"), // 13:30 IST Dec 19
        updatedAt: new Date("2026-12-19T08:00:00.000Z"),
      },
      // Scenario 3: Returning user with an old Aug enquiry + new enquiry today
      {
        _id: e3Old,
        userId: u3ReturningOldUser,
        courseId: "python-core",
        nameSnapshot: "Meera Joshi (Old Name)",
        emailSnapshot: "meera.joshi@synthetic.test",
        phoneSnapshot: "+91 98333-44556",
        city: "Delhi NCR",
        message: "Old August enquiry.",
        route: "/",
        idempotencyKey: "k-3old",
        requestFingerprint: "fp-secret-3old",
        createdAt: new Date("2026-08-10T06:00:00.000Z"),
        updatedAt: new Date("2026-08-10T06:00:00.000Z"),
      },
      {
        _id: e3Today,
        userId: u3ReturningOldUser,
        courseId: "python-core",
        nameSnapshot: "Meera Joshi",
        emailSnapshot: "meera.joshi@synthetic.test",
        phoneSnapshot: "+91 98333-99999",
        city: "Bengaluru",
        message: "Returning today to join December cohort.",
        route: "/",
        idempotencyKey: "k-3today",
        requestFingerprint: "fp-secret-3today",
        createdAt: new Date("2026-12-19T05:30:00.000Z"),
        updatedAt: new Date("2026-12-19T05:30:00.000Z"),
      },
      // Scenario 5: Direct only
      {
        _id: e4Direct,
        userId: u4DirectOnly,
        courseId: "python-core",
        nameSnapshot: "Kabir Menon",
        emailSnapshot: "kabir.menon@synthetic.test",
        phoneSnapshot: "9844455667",
        city: "Mumbai",
        message: "Found via word of mouth.",
        route: "/",
        idempotencyKey: "k-4",
        requestFingerprint: "fp-secret-4",
        createdAt: new Date("2026-12-19T05:00:00.000Z"),
        updatedAt: new Date("2026-12-19T05:00:00.000Z"),
      },
      // Scenario 6: Earlier enquiry attributed (instagram), latest enquiry is direct!
      {
        _id: e5EarlierAttr,
        userId: u5LatestDirectEarlierAttr,
        courseId: "python-core",
        nameSnapshot: "Priya Deshmukh",
        emailSnapshot: "priya.deshmukh@synthetic.test",
        phoneSnapshot: "+91 98555-66778",
        city: "Hyderabad",
        message: "Saw Instagram reel.",
        route: "/",
        idempotencyKey: "k-5a",
        requestFingerprint: "fp-secret-5a",
        createdAt: new Date("2026-12-19T02:00:00.000Z"),
        updatedAt: new Date("2026-12-19T02:00:00.000Z"),
      },
      {
        _id: e5LatestDirect,
        userId: u5LatestDirectEarlierAttr,
        courseId: "python-core",
        nameSnapshot: "Priya Deshmukh",
        emailSnapshot: "priya.deshmukh@synthetic.test",
        phoneSnapshot: "+91 98555-66778",
        city: "Hyderabad",
        message: "Came back directly to ask about fees.",
        route: "/",
        idempotencyKey: "k-5b",
        requestFingerprint: "fp-secret-5b",
        createdAt: new Date("2026-12-19T08:30:00.000Z"),
        updatedAt: new Date("2026-12-19T08:30:00.000Z"),
      },
      // Scenario 8: Missing snapshot phone & city -> fallback to canonical user
      {
        _id: e6Fallback,
        userId: u6MissingSnapshotFallback,
        courseId: "python-core",
        nameSnapshot: "Siddharth Rao",
        emailSnapshot: "siddharth.rao@synthetic.test",
        phoneSnapshot: "",
        city: null,
        message: "Need syllabus PDF.",
        route: "/",
        idempotencyKey: "k-6",
        requestFingerprint: "fp-secret-6",
        createdAt: new Date("2026-12-19T06:00:00.000Z"),
        updatedAt: new Date("2026-12-19T06:00:00.000Z"),
      },
      // Scenario 9: Malformed legacy non-string fields
      {
        _id: e7Malformed,
        userId: u7MalformedLegacy,
        courseId: "python-core",
        nameSnapshot: "Neha Kapoor",
        emailSnapshot: "neha.kapoor@synthetic.test",
        phoneSnapshot: 9877788990, // numeric instead of string -> falls back to user.phone
        city: { legacy: true }, // object instead of string -> falls back to user.city ("Jaipur")
        message: "Legacy formatted submission.",
        route: "/",
        idempotencyKey: "k-7",
        requestFingerprint: "fp-secret-7",
        createdAt: new Date("2026-12-19T07:00:00.000Z"),
        updatedAt: new Date("2026-12-19T07:00:00.000Z"),
      },
      // Scenario 10: 30 seconds before IST midnight (belongs to Dec 18, NOT Dec 19 Today!)
      {
        _id: e8YesterdayIst,
        userId: u8BeforeMidnightIst,
        courseId: "python-core",
        nameSnapshot: "Vikram Bhatia",
        emailSnapshot: "vikram.bhatia@synthetic.test",
        phoneSnapshot: "+91 98888-99001",
        city: "Kolkata",
        message: "Submitted late Dec 18 IST.",
        route: "/",
        idempotencyKey: "k-8",
        requestFingerprint: "fp-secret-8",
        createdAt: new Date("2026-12-18T18:29:30.000Z"), // 23:59:30 IST Dec 18
        updatedAt: new Date("2026-12-18T18:29:30.000Z"),
      },
    ]);

    // Seed utm_campaigns linked 1:1 to attributed enquiries only
    await db.collection("utm_campaigns").insertMany([
      {
        userId: u1SingleAttr,
        enquiryId: e1,
        utm_source: "instagram",
        utm_medium: "paid_social",
        utm_campaign: "ig_python_dec",
        utm_content: "reel_01",
        route: "/",
        createdAt: new Date("2026-12-19T04:00:00.000Z"),
        updatedAt: new Date("2026-12-19T04:00:00.000Z"),
      },
      {
        // e2a has instagram, e2b (latest) has google -> instagram total = 3 across all matching enquiries!
        userId: u2MultiCampaign,
        enquiryId: e2a,
        utm_source: "instagram",
        utm_medium: "paid_social",
        utm_campaign: "ig_python_dec",
        route: "/",
        createdAt: new Date("2026-12-18T18:30:30.000Z"),
        updatedAt: new Date("2026-12-18T18:30:30.000Z"),
      },
      {
        userId: u2MultiCampaign,
        enquiryId: e2b,
        utm_source: "google",
        utm_medium: "cpc",
        utm_campaign: "search_python_core",
        utm_term: "python course india",
        route: "/",
        createdAt: new Date("2026-12-19T08:00:00.000Z"),
        updatedAt: new Date("2026-12-19T08:00:00.000Z"),
      },
      {
        userId: u3ReturningOldUser,
        enquiryId: e3Today,
        utm_source: "google",
        utm_medium: "cpc",
        utm_campaign: "retargeting_dec",
        route: "/",
        createdAt: new Date("2026-12-19T05:30:00.000Z"),
        updatedAt: new Date("2026-12-19T05:30:00.000Z"),
      },
      {
        // Scenario 6: linked ONLY to e5EarlierAttr, NOT to e5LatestDirect!
        userId: u5LatestDirectEarlierAttr,
        enquiryId: e5EarlierAttr,
        utm_source: "instagram",
        utm_medium: "social",
        utm_campaign: "ig_reels_boost",
        route: "/",
        createdAt: new Date("2026-12-19T02:00:00.000Z"),
        updatedAt: new Date("2026-12-19T02:00:00.000Z"),
      },
      {
        // Scenario 9: malformed utm_source object + empty whitespace utm_medium -> treated as unattributed
        userId: u7MalformedLegacy,
        enquiryId: e7Malformed,
        utm_source: { bad: 123 },
        utm_medium: "   ",
        route: "/",
        createdAt: new Date("2026-12-19T07:00:00.000Z"),
        updatedAt: new Date("2026-12-19T07:00:00.000Z"),
      },
      {
        userId: u8BeforeMidnightIst,
        enquiryId: e8YesterdayIst,
        utm_source: "youtube",
        utm_medium: "video",
        utm_campaign: "yt_dec",
        route: "/",
        createdAt: new Date("2026-12-18T18:29:30.000Z"),
        updatedAt: new Date("2026-12-18T18:29:30.000Z"),
      },
    ]);
  });

  afterAll(async () => {
    await closeDatabaseConnection();
    await client.close();
    await mongod.stop();
  });

  it("calculates Today (IST) stats accurately across all 10 scenarios with Top Source over ALL matching enquiries", async () => {
    const range = resolveDateRange({ period: "today" }, FIXED_NOW);
    const stats = await repo.getStats(
      { startUtc: range.startUtc, endUtc: range.endUtc, attribution: "all" },
      range.meta
    );

    // Today has 7 unique users (u1..u7); u8 was at 23:59:30 IST Dec 18 (excluded!)
    // Total enquiries today: u1(1) + u2(2) + u3(1) + u4(1) + u5(2) + u6(1) + u7(1) = 9
    // Attributed leads: u1, u2, u3, u5 = 4
    // Direct leads: u4, u6, u7 = 3 (u7 had malformed non-string utm_source)
    // Top Source across ALL matching enquiries: instagram = 3 (e1, e2a, e5EarlierAttr), google = 2 (e2b, e3Today)
    // Notice if Top Source had mistakenly only looked at each user's latest enquiry, google would have won (2 vs 1)!
    expect(stats.uniqueLeads).toBe(7);
    expect(stats.totalEnquiries).toBe(9);
    expect(stats.attributedLeads).toBe(4);
    expect(stats.directLeads).toBe(3);
    expect(stats.attributedLeads + stats.directLeads).toBe(stats.uniqueLeads);
    expect(stats.topSource).toEqual({ source: "instagram", count: 3 });
  });

  it("includes yesterday IST enquiry in Last 7 Days and keeps stats/table/CSV in exact agreement", async () => {
    const range = resolveDateRange({ period: "last_7_days" }, FIXED_NOW);
    const filters = { startUtc: range.startUtc, endUtc: range.endUtc, attribution: "all" as const };

    const [stats, table, exported] = await Promise.all([
      repo.getStats(filters, range.meta),
      repo.getPaginatedLeads(filters, range.meta, { sort: "latest", page: 1, limit: 25 }),
      repo.getExportLeads(filters, { sort: "latest", maxRows: 1000 }),
    ]);

    expect(stats.uniqueLeads).toBe(8);
    expect(stats.totalEnquiries).toBe(10);
    expect(stats.attributedLeads).toBe(5);
    expect(stats.directLeads).toBe(3);
    expect(table.pagination.totalItems).toBe(stats.uniqueLeads);
    expect(table.items.length).toBe(8);
    expect(exported.totalMatching).toBe(stats.uniqueLeads);
    expect(exported.items.length).toBe(8);
    expect(exported.truncated).toBe(false);

    // CSV row count (excluding header & trailing newline) equals uniqueLeads
    const csv = buildLeadsCsv(exported.items);
    const dataRows = csv.slice(1).trim().split("\r\n").slice(1);
    expect(dataRows.length).toBe(8);
  });

  it("represents latest-direct + earlier-attributed lead without attaching wrong campaign, and handles fallbacks & malformed types", async () => {
    const range = resolveDateRange({ period: "today" }, FIXED_NOW);
    const table = await repo.getPaginatedLeads(
      { startUtc: range.startUtc, endUtc: range.endUtc, attribution: "all" },
      range.meta,
      { sort: "latest", page: 1, limit: 25 }
    );

    const priya = table.items.find((r) => r.id === u5LatestDirectEarlierAttr.toHexString());
    expect(priya).toBeDefined();
    expect(priya?.matchingEnquiryCount).toBe(2);
    expect(priya?.latestEnquiryIsAttributed).toBe(false);
    expect(priya?.hasAnyAttributedEnquiry).toBe(true);
    expect(priya?.latestUtm).toBeNull(); // MUST NOT show earlier Instagram campaign as latest!

    // Returning user uses latest snapshot contact details (updated name/phone/city)
    const meera = table.items.find((r) => r.id === u3ReturningOldUser.toHexString());
    expect(meera?.name).toBe("Meera Joshi");
    expect(meera?.phone).toBe("+91 98333-99999");
    expect(meera?.city).toBe("Bengaluru");
    expect(meera?.firstRegistrationAt).toBe("2026-08-10T06:00:00.000Z");

    // Missing historical phone/city falls back to canonical user
    const siddharth = table.items.find((r) => r.id === u6MissingSnapshotFallback.toHexString());
    expect(siddharth?.phone).toBe("+91 98666-77889");
    expect(siddharth?.city).toBe("Chennai");

    // Malformed non-string fields safely fall back without crashing or stringifying objects
    const neha = table.items.find((r) => r.id === u7MalformedLegacy.toHexString());
    expect(neha?.phone).toBe("+91 98777-88990");
    expect(neha?.city).toBe("Jaipur");
    expect(neha?.latestEnquiryIsAttributed).toBe(false);
    expect(neha?.hasAnyAttributedEnquiry).toBe(false);
  });

  it("filters consistently by attribution type, phone digits search, city, and UTM fields", async () => {
    const range = resolveDateRange({ period: "today" }, FIXED_NOW);

    // Attribution = direct
    const [directStats, directLeads] = await Promise.all([
      repo.getStats(
        { startUtc: range.startUtc, endUtc: range.endUtc, attribution: "direct" },
        range.meta
      ),
      repo.getPaginatedLeads(
        { startUtc: range.startUtc, endUtc: range.endUtc, attribution: "direct" },
        range.meta,
        { sort: "latest", page: 1, limit: 25 }
      ),
    ]);
    expect(directStats.uniqueLeads).toBe(3);
    expect(directStats.attributedLeads).toBe(0);
    expect(directStats.directLeads).toBe(3);
    expect(directStats.topSource).toBeNull();
    expect(directLeads.pagination.totalItems).toBe(3);

    // Phone search without dashes/spaces matches "+91 98111-22334"
    const phoneSearch = await repo.getPaginatedLeads(
      {
        startUtc: range.startUtc,
        endUtc: range.endUtc,
        attribution: "all",
        search: "9811122334",
      },
      range.meta,
      { sort: "latest", page: 1, limit: 25 }
    );
    expect(phoneSearch.items.map((i) => i.name)).toEqual(["Ananya Verma"]);

    // Filter options are sorted, distinct, and omit malformed non-strings
    const opts = await repo.getFilterOptions(range.startUtc, range.endUtc, range.meta);
    expect(opts.utmSources).toEqual(["google", "instagram"]);
    expect(opts.cities).toContain("Jaipur");
    expect(opts.cities).toContain("Chennai");
    expect(opts.courses).toEqual([{ id: "python-core", label: "Python Core" }]);
  });

  it("returns isolated per-enquiry attribution in lead detail and supports matching vs all history", async () => {
    const range = resolveDateRange({ period: "today" }, FIXED_NOW);

    // Returning user has 1 matching enquiry today, 2 all-time enquiries
    const matchingOnly = await repo.getLeadDetail(u3ReturningOldUser.toHexString(), range, {
      historyScope: "matching",
      page: 1,
      limit: 20,
    });
    expect(matchingOnly?.lead.matchingEnquiryCount).toBe(1);
    expect(matchingOnly?.lead.totalAllTimeEnquiries).toBe(2);
    expect(matchingOnly?.enquiries.length).toBe(1);

    const allHistory = await repo.getLeadDetail(u3ReturningOldUser.toHexString(), range, {
      historyScope: "all",
      page: 1,
      limit: 20,
    });
    expect(allHistory?.enquiries.length).toBe(2);
    expect(allHistory?.enquiries[0]?.isAttributed).toBe(true);
    expect(allHistory?.enquiries[1]?.isAttributed).toBe(false);

    // Priya's two enquiries today: newest is direct, older has Instagram campaign
    const priyaDetail = await repo.getLeadDetail(u5LatestDirectEarlierAttr.toHexString(), range, {
      historyScope: "matching",
      page: 1,
      limit: 20,
    });
    expect(priyaDetail?.enquiries.length).toBe(2);
    expect(priyaDetail?.enquiries[0]?.isAttributed).toBe(false);
    expect(priyaDetail?.enquiries[0]?.utm).toBeNull();
    expect(priyaDetail?.enquiries[1]?.isAttributed).toBe(true);
    expect(priyaDetail?.enquiries[1]?.utm?.utm_source).toBe("instagram");

    // Non-existent lead returns null
    const missing = await repo.getLeadDetail("6500000000000000000000ff", range, {
      historyScope: "matching",
      page: 1,
      limit: 20,
    });
    expect(missing).toBeNull();
  });

  it("verifies API route handlers end-to-end (200, 400, 404, 405, 503)", async () => {
    const prevUri = process.env.MONGODB_URI;
    const prevDbName = process.env.MONGODB_DB_NAME;

    try {
      // 1. Missing config -> HTTP 503 (never fake 200!)
      delete process.env.MONGODB_URI;
      delete process.env.MONGODB_DB_NAME;
      await closeDatabaseConnection();

      const unconfiguredRes = await statsPost(
        new Request("http://127.0.0.1:3000/api/dashboard/stats", {
          method: "POST",
          headers: { "Content-Type": "application/json", host: "127.0.0.1:3000" },
          body: JSON.stringify({ period: "today" }),
        })
      );
      expect(unconfiguredRes.status).toBe(503);
      expect(unconfiguredRes.headers.get("Cache-Control")).toContain("no-store");

      // 2. Method not allowed -> 405
      const getRes = statsGet();
      expect(getRes.status).toBe(405);

      // 3. Configure synthetic DB URI and test all 5 endpoints
      process.env.MONGODB_URI = `${mongod.getUri()}lalima_synthetic_test`;

      const customRangePayload = {
        period: "custom",
        startDate: "2026-12-19",
        endDate: "2026-12-19",
      };

      const sRes = await statsPost(
        new Request("http://127.0.0.1:3000/api/dashboard/stats", {
          method: "POST",
          headers: { "Content-Type": "application/json", host: "127.0.0.1:3000" },
          body: JSON.stringify(customRangePayload),
        })
      );
      expect(sRes.status).toBe(200);
      const sJson = await sRes.json();
      expect(sJson.ok).toBe(true);
      expect(sJson.data.uniqueLeads).toBe(7);

      const lRes = await leadsPost(
        new Request("http://127.0.0.1:3000/api/dashboard/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json", host: "127.0.0.1:3000" },
          body: JSON.stringify({ ...customRangePayload, page: 1, limit: 10, sort: "latest" }),
        })
      );
      expect(lRes.status).toBe(200);
      const lJson = await lRes.json();
      expect(lJson.data.items.length).toBe(7);

      const fRes = await filtersPost(
        new Request("http://127.0.0.1:3000/api/dashboard/filters", {
          method: "POST",
          headers: { "Content-Type": "application/json", host: "127.0.0.1:3000" },
          body: JSON.stringify(customRangePayload),
        })
      );
      expect(fRes.status).toBe(200);

      const dRes = await detailPost(
        new Request(
          `http://127.0.0.1:3000/api/dashboard/leads/${u5LatestDirectEarlierAttr.toHexString()}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", host: "127.0.0.1:3000" },
            body: JSON.stringify({ ...customRangePayload, historyScope: "matching" }),
          }
        ),
        { params: Promise.resolve({ id: u5LatestDirectEarlierAttr.toHexString() }) }
      );
      expect(dRes.status).toBe(200);

      // Invalid ObjectId -> 400
      const badIdRes = await detailPost(
        new Request("http://127.0.0.1:3000/api/dashboard/leads/not-valid", {
          method: "POST",
          headers: { "Content-Type": "application/json", host: "127.0.0.1:3000" },
          body: JSON.stringify(customRangePayload),
        }),
        { params: Promise.resolve({ id: "not-valid" }) }
      );
      expect(badIdRes.status).toBe(400);

      // Missing lead -> 404
      const notFoundRes = await detailPost(
        new Request("http://127.0.0.1:3000/api/dashboard/leads/6500000000000000000000ff", {
          method: "POST",
          headers: { "Content-Type": "application/json", host: "127.0.0.1:3000" },
          body: JSON.stringify(customRangePayload),
        }),
        { params: Promise.resolve({ id: "6500000000000000000000ff" }) }
      );
      expect(notFoundRes.status).toBe(404);

      // Export CSV -> 200 with BOM & metadata headers
      const csvRes = await exportPost(
        new Request("http://127.0.0.1:3000/api/dashboard/export", {
          method: "POST",
          headers: { "Content-Type": "application/json", host: "127.0.0.1:3000" },
          body: JSON.stringify(customRangePayload),
        })
      );
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers.get("Content-Type")).toContain("text/csv");
      expect(csvRes.headers.get("X-Export-Row-Count")).toBe("7");
      expect(csvRes.headers.get("X-Export-Truncated")).toBe("false");
      const csvBytes = new Uint8Array(await csvRes.arrayBuffer());
      // Verify UTF-8 BOM (EF BB BF) is transmitted on the wire for Excel compatibility
      expect(csvBytes[0]).toBe(0xef);
      expect(csvBytes[1]).toBe(0xbb);
      expect(csvBytes[2]).toBe(0xbf);
      const csvBody = new TextDecoder("utf-8").decode(csvBytes);
      expect(csvBody).not.toContain("fp-secret-");
      expect(csvBody).toContain('"Ananya Verma"');

      // Repeated connection-sensitive requests reuse healthy pool cleanly
      const [r1, r2, r3] = await Promise.all([
        statsPost(
          new Request("http://127.0.0.1:3000/api/dashboard/stats", {
            method: "POST",
            headers: { "Content-Type": "application/json", host: "127.0.0.1:3000" },
            body: JSON.stringify(customRangePayload),
          })
        ),
        leadsPost(
          new Request("http://127.0.0.1:3000/api/dashboard/leads", {
            method: "POST",
            headers: { "Content-Type": "application/json", host: "127.0.0.1:3000" },
            body: JSON.stringify(customRangePayload),
          })
        ),
        filtersPost(
          new Request("http://127.0.0.1:3000/api/dashboard/filters", {
            method: "POST",
            headers: { "Content-Type": "application/json", host: "127.0.0.1:3000" },
            body: JSON.stringify(customRangePayload),
          })
        ),
      ]);
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(r3.status).toBe(200);

      // Database unavailable -> sanitized HTTP 500 (never fake 200!)
      await closeDatabaseConnection();
      process.env.MONGODB_URI = "mongodb://127.0.0.1:1/lalima_unreachable?serverSelectionTimeoutMS=500";
      const unavailableRes = await statsPost(
        new Request("http://127.0.0.1:3000/api/dashboard/stats", {
          method: "POST",
          headers: { "Content-Type": "application/json", host: "127.0.0.1:3000" },
          body: JSON.stringify(customRangePayload),
        })
      );
      expect(unavailableRes.status).toBe(500);
      const unavailableJson = await unavailableRes.json();
      expect(unavailableJson.ok).toBe(false);
      expect(unavailableJson.error.code).toBe("DATABASE_UNAVAILABLE");
      expect(JSON.stringify(unavailableJson)).not.toContain("127.0.0.1");
    } finally {
      await closeDatabaseConnection();
      if (prevUri === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = prevUri;
      if (prevDbName === undefined) delete process.env.MONGODB_DB_NAME;
      else process.env.MONGODB_DB_NAME = prevDbName;
    }
  });
});
