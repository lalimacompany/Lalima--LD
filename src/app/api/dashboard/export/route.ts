import { ERROR_CODES, HTTP_STATUS, QUERY_LIMITS } from "@/server/config/constants";
import { dashboardService } from "@/server/services/dashboard.service";
import {
  enforceApiAccess,
  handleApiError,
  jsonError,
  methodNotAllowed,
  PRIVATE_NO_STORE_HEADERS,
  readValidatedJsonBody,
} from "@/server/utils/response";
import {
  ExportRequestSchema,
  formatZodErrors,
} from "@/server/validators/dashboard.validator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const accessError = enforceApiAccess(request);
  if (accessError) return accessError;

  const parsedBody = await readValidatedJsonBody(request);
  if (!parsedBody.ok) return parsedBody.response;

  const validation = ExportRequestSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    const formatted = formatZodErrors(validation.error);
    return jsonError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      formatted.message,
      formatted.details
    );
  }

  try {
    const result = await dashboardService.exportLeadsCsv(validation.data);
    return new Response(result.csv, {
      status: HTTP_STATUS.OK,
      headers: {
        ...PRIVATE_NO_STORE_HEADERS,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${result.filename}"`,
        "X-Export-Row-Count": String(result.exportedCount),
        "X-Export-Total-Matching": String(result.totalMatching),
        "X-Export-Truncated": result.truncated ? "true" : "false",
        "X-Export-Limit": String(QUERY_LIMITS.EXPORT_MAX_ROWS),
      },
    });
  } catch (error) {
    return handleApiError("/api/dashboard/export", error);
  }
}

export function GET() {
  return methodNotAllowed("POST");
}
export function PUT() {
  return methodNotAllowed("POST");
}
export function PATCH() {
  return methodNotAllowed("POST");
}
export function DELETE() {
  return methodNotAllowed("POST");
}
