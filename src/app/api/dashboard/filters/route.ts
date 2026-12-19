import { ERROR_CODES, HTTP_STATUS } from "@/server/config/constants";
import { dashboardService } from "@/server/services/dashboard.service";
import {
  enforceApiAccess,
  handleApiError,
  jsonError,
  jsonSuccess,
  methodNotAllowed,
  readValidatedJsonBody,
} from "@/server/utils/response";
import {
  FiltersOptionsRequestSchema,
  formatZodErrors,
} from "@/server/validators/dashboard.validator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const accessError = enforceApiAccess(request);
  if (accessError) return accessError;

  const parsedBody = await readValidatedJsonBody(request);
  if (!parsedBody.ok) return parsedBody.response;

  const validation = FiltersOptionsRequestSchema.safeParse(parsedBody.body);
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
    const data = await dashboardService.getFilterOptions(validation.data);
    return jsonSuccess(data);
  } catch (error) {
    return handleApiError("/api/dashboard/filters", error);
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
