import "server-only";
import { NextResponse } from "next/server";
import { ERROR_CODES, HTTP_STATUS, QUERY_LIMITS } from "@/server/config/constants";
import { evaluateDashboardAccess } from "@/server/config/auth-guard";
import { DatabaseConfigError, DatabaseUnavailableError } from "@/server/config/db";
import { DateRangeValidationError } from "@/server/utils/dateRange";
import { logger } from "@/server/utils/logger";

export const PRIVATE_NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

export function jsonSuccess<T>(data: T, status: number = HTTP_STATUS.OK): NextResponse {
  return NextResponse.json(
    { ok: true, data },
    {
      status,
      headers: PRIVATE_NO_STORE_HEADERS,
    }
  );
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  details?: Record<string, string[]>
): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    },
    {
      status,
      headers: PRIVATE_NO_STORE_HEADERS,
    }
  );
}

export function methodNotAllowed(allowed = "POST"): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: ERROR_CODES.METHOD_NOT_ALLOWED,
        message: `Method not allowed. Use ${allowed}.`,
      },
    },
    {
      status: HTTP_STATUS.METHOD_NOT_ALLOWED,
      headers: {
        ...PRIVATE_NO_STORE_HEADERS,
        Allow: allowed,
      },
    }
  );
}

export function enforceApiAccess(request: Request): NextResponse | null {
  const access = evaluateDashboardAccess(request.headers.get("host"));
  if (!access.allowed) {
    return jsonError(
      HTTP_STATUS.FORBIDDEN,
      ERROR_CODES.ACCESS_PROTECTION_REQUIRED,
      "Hosted access is disabled until approved access protection is configured for this dashboard."
    );
  }
  return null;
}

export async function readValidatedJsonBody(
  request: Request
): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return {
      ok: false,
      response: jsonError(
        HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE,
        ERROR_CODES.UNSUPPORTED_MEDIA_TYPE,
        "Content-Type must be application/json."
      ),
    };
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const parsedLength = Number(contentLength);
    if (Number.isFinite(parsedLength) && parsedLength > QUERY_LIMITS.MAX_REQUEST_BODY_BYTES) {
      return {
        ok: false,
        response: jsonError(
          HTTP_STATUS.PAYLOAD_TOO_LARGE,
          ERROR_CODES.PAYLOAD_TOO_LARGE,
          "Request body is too large."
        ),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: jsonError(
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.MALFORMED_JSON,
        "Unable to read request body."
      ),
    };
  }

  if (Buffer.byteLength(rawText, "utf8") > QUERY_LIMITS.MAX_REQUEST_BODY_BYTES) {
    return {
      ok: false,
      response: jsonError(
        HTTP_STATUS.PAYLOAD_TOO_LARGE,
        ERROR_CODES.PAYLOAD_TOO_LARGE,
        "Request body is too large."
      ),
    };
  }

  if (rawText.trim().length === 0) {
    return { ok: true, body: {} };
  }

  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        ok: false,
        response: jsonError(
          HTTP_STATUS.BAD_REQUEST,
          ERROR_CODES.MALFORMED_JSON,
          "Request body must be a JSON object."
        ),
      };
    }
    return { ok: true, body: parsed };
  } catch {
    return {
      ok: false,
      response: jsonError(
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.MALFORMED_JSON,
        "Malformed JSON in request body."
      ),
    };
  }
}

export function handleApiError(routeName: string, error: unknown): NextResponse {
  if (error instanceof DateRangeValidationError) {
    return jsonError(HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, error.message, {
      [error.field]: [error.message],
    });
  }

  if (error instanceof DatabaseConfigError) {
    logger.error("DB_CONFIG_ERROR", "Dashboard database configuration error", {
      route: routeName,
      code: error.code,
    });
    return jsonError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      ERROR_CODES.CONFIGURATION_ERROR,
      error.publicMessage
    );
  }

  if (error instanceof DatabaseUnavailableError) {
    logger.error("DB_UNAVAILABLE", "MongoDB unavailable during dashboard query", {
      route: routeName,
    });
    return jsonError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ERROR_CODES.DATABASE_UNAVAILABLE,
      "Unable to reach the database right now. Please try again shortly."
    );
  }

  logger.error("DASHBOARD_API_ERROR", "Unexpected dashboard API failure", {
    route: routeName,
    errorName: error instanceof Error ? error.name : "UnknownError",
  });

  return jsonError(
    HTTP_STATUS.INTERNAL_SERVER_ERROR,
    ERROR_CODES.INTERNAL_ERROR,
    "Unable to process this dashboard request. Please try again."
  );
}
