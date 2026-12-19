import "server-only";
import crypto from "crypto";
import { Db, MongoClient, MongoClientOptions } from "mongodb";
import { logger } from "@/server/utils/logger";

export type DatabaseConfigErrorCode =
  | "MONGODB_URI_MISSING"
  | "MONGODB_URI_INVALID"
  | "MONGODB_DB_NAME_MISSING"
  | "MONGODB_DB_NAME_CONFLICT";

export class DatabaseConfigError extends Error {
  constructor(
    public readonly code: DatabaseConfigErrorCode,
    public readonly publicMessage: string
  ) {
    super(code);
    this.name = "DatabaseConfigError";
  }
}

export class DatabaseUnavailableError extends Error {
  constructor(message = "MONGODB_UNAVAILABLE") {
    super(message);
    this.name = "DatabaseUnavailableError";
  }
}

export interface ResolvedMongoConfig {
  uri: string;
  dbName: string;
  source: "uri" | "env" | "both-matched";
}

/**
 * Extracts an explicit database name from a MongoDB connection URI path,
 * or returns null when no database path segment is present.
 * Never logs or exposes the connection string.
 */
export function extractDbNameFromMongoUri(rawUri: string): string | null {
  const trimmed = rawUri.trim();
  if (!trimmed.startsWith("mongodb://") && !trimmed.startsWith("mongodb+srv://")) {
    throw new DatabaseConfigError(
      "MONGODB_URI_INVALID",
      "Database configuration is invalid. Please verify MONGODB_URI."
    );
  }

  const schemeEnd = trimmed.indexOf("://") + 3;
  const queryStart = trimmed.indexOf("?", schemeEnd);
  const withoutQuery = queryStart === -1 ? trimmed : trimmed.slice(0, queryStart);
  const firstSlash = withoutQuery.indexOf("/", schemeEnd);

  if (firstSlash === -1) {
    return null;
  }

  const rawPath = withoutQuery.slice(firstSlash + 1).trim();
  if (!rawPath) {
    return null;
  }

  // Reject extra path segments that are not a single database name
  if (rawPath.includes("/")) {
    throw new DatabaseConfigError(
      "MONGODB_URI_INVALID",
      "Database configuration is invalid. Please verify MONGODB_URI."
    );
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(rawPath).trim();
  } catch {
    throw new DatabaseConfigError(
      "MONGODB_URI_INVALID",
      "Database configuration is invalid. Please verify MONGODB_URI."
    );
  }

  return decoded.length > 0 ? decoded : null;
}

/**
 * Resolves the MongoDB connection URI and target database name strictly:
 * - Primary source: explicit database path inside MONGODB_URI.
 * - Optional fallback: non-secret MONGODB_DB_NAME when URI lacks a database path.
 * - Conflict protection: if both specify different database names, throw a configuration error.
 * - No silent fallback to default/guessed databases.
 */
export function resolveMongoConfig(env: NodeJS.ProcessEnv = process.env): ResolvedMongoConfig {
  const rawUri = env.MONGODB_URI?.trim();
  if (!rawUri) {
    throw new DatabaseConfigError(
      "MONGODB_URI_MISSING",
      "Database connection is not configured. Please set MONGODB_URI in .env.local."
    );
  }

  const uriDbName = extractDbNameFromMongoUri(rawUri);
  const envDbName = env.MONGODB_DB_NAME?.trim() || null;

  if (uriDbName && envDbName) {
    if (uriDbName !== envDbName) {
      throw new DatabaseConfigError(
        "MONGODB_DB_NAME_CONFLICT",
        "Database configuration mismatch: MONGODB_URI and MONGODB_DB_NAME specify different databases."
      );
    }
    return { uri: rawUri, dbName: uriDbName, source: "both-matched" };
  }

  if (uriDbName) {
    return { uri: rawUri, dbName: uriDbName, source: "uri" };
  }

  if (envDbName) {
    return { uri: rawUri, dbName: envDbName, source: "env" };
  }

  throw new DatabaseConfigError(
    "MONGODB_DB_NAME_MISSING",
    "Database name is missing. Include the target database name in MONGODB_URI or set MONGODB_DB_NAME."
  );
}

interface MongoCache {
  client: MongoClient | null;
  promise: Promise<MongoClient> | null;
  configFingerprint: string | null;
}

declare global {
  var __lalimaMongoCache: MongoCache | undefined;
}

const cached: MongoCache = globalThis.__lalimaMongoCache ?? {
  client: null,
  promise: null,
  configFingerprint: null,
};

if (!globalThis.__lalimaMongoCache) {
  globalThis.__lalimaMongoCache = cached;
}

function fingerprintConfig(uri: string, dbName: string): string {
  return crypto.createHash("sha256").update(`${uri}\0${dbName}`).digest("hex");
}

function resetCache(): void {
  cached.client = null;
  cached.promise = null;
  cached.configFingerprint = null;
}

export async function closeDatabaseConnection(): Promise<void> {
  const existing = cached.client;
  resetCache();
  if (existing) {
    try {
      await existing.close();
    } catch {
      // Ignore close errors during cleanup
    }
  }
}

export async function getReadOnlyDb(): Promise<{ db: Db; dbName: string }> {
  const { uri, dbName } = resolveMongoConfig();
  const nextFingerprint = fingerprintConfig(uri, dbName);

  // If configuration changed (e.g., during tests or env reload), recycle cleanly
  if (cached.configFingerprint && cached.configFingerprint !== nextFingerprint) {
    await closeDatabaseConnection();
  }

  if (cached.client && cached.configFingerprint === nextFingerprint) {
    return { db: cached.client.db(dbName), dbName };
  }

  if (!cached.promise) {
    const connectTimeoutMs = process.env.NODE_ENV === "test" ? 1500 : 10000;
    const options: MongoClientOptions = {
      serverSelectionTimeoutMS: connectTimeoutMs,
      connectTimeoutMS: connectTimeoutMs,
      socketTimeoutMS: 20000,
      maxPoolSize: 10,
      minPoolSize: 0,
      retryReads: true,
      retryWrites: false,
      appName: "lalima-leads-dashboard-readonly",
    };

    const client = new MongoClient(uri, options);
    cached.configFingerprint = nextFingerprint;

    client.on("topologyClosed", () => {
      if (cached.client === client) {
        resetCache();
      }
    });

    cached.promise = client
      .connect()
      .then(async (connected) => {
        await connected.db(dbName).command({ ping: 1 });
        cached.client = connected;
        return connected;
      })
      .catch(async (err: unknown) => {
        resetCache();
        try {
          await client.close();
        } catch {
          // Ignore close error on failed connect
        }
        logger.error("MONGODB_CONNECT_FAILED", "Failed to establish MongoDB connection", {
          errorName: err instanceof Error ? err.name : "UnknownError",
        });
        throw new DatabaseUnavailableError("MONGODB_CONNECT_FAILED");
      });
  }

  try {
    const client = await cached.promise;
    return { db: client.db(dbName), dbName };
  } catch (err) {
    resetCache();
    if (err instanceof DatabaseConfigError || err instanceof DatabaseUnavailableError) {
      throw err;
    }
    throw new DatabaseUnavailableError("MONGODB_CONNECT_FAILED");
  }
}
