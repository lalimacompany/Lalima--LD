import "server-only";

type LogLevel = "info" | "warn" | "error";

const REDACTED_KEYS = new Set([
  "uri",
  "mongodb_uri",
  "connectionstring",
  "password",
  "secret",
  "token",
  "email",
  "phone",
  "name",
  "message",
  "search",
  "authorization",
  "cookie",
]);

function sanitizeMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      safe[key] = "[REDACTED]";
      continue;
    }
    if (typeof value === "string") {
      // Never leak connection strings or credentials inside log strings
      if (value.includes("mongodb://") || value.includes("mongodb+srv://")) {
        safe[key] = "[REDACTED_URI]";
      } else {
        safe[key] = value.slice(0, 200);
      }
    } else if (typeof value === "number" || typeof value === "boolean" || value === null) {
      safe[key] = value;
    }
  }
  return safe;
}

function writeLog(level: LogLevel, event: string, message: string, meta?: Record<string, unknown>) {
  if (process.env.NODE_ENV === "test" && process.env.DEBUG_TESTS !== "1") {
    return;
  }
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    event,
    message,
    ...(meta ? { meta: sanitizeMeta(meta) } : {}),
  };
  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export const logger = {
  info: (event: string, message: string, meta?: Record<string, unknown>) =>
    writeLog("info", event, message, meta),
  warn: (event: string, message: string, meta?: Record<string, unknown>) =>
    writeLog("warn", event, message, meta),
  error: (event: string, message: string, meta?: Record<string, unknown>) =>
    writeLog("error", event, message, meta),
};
