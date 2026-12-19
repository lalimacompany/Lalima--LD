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
  formatZodErrors,
  isValidObjectIdString,
  LeadDetailRequestSchema,
} from "@/server/validators/dashboard.validator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const accessError = enforceApiAccess(request);
  if (accessError) return accessError;

  const { id } = await context.params;
  if (!isValidObjectIdString(id)) {
    return jsonError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      "Invalid lead identifier.",
      { id: ["Lead identifier must be a valid 24-character hexadecimal ID."] }
    );
  }

  const parsedBody = await readValidatedJsonBody(request);
  if (!parsedBody.ok) return parsedBody.response;

  const validation = LeadDetailRequestSchema.safeParse(parsedBody.body);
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
    const data = await dashboardService.getLeadDetail(id, validation.data);
    if (!data) {
      return jsonError(
        HTTP_STATUS.NOT_FOUND,
        ERROR_CODES.NOT_FOUND,
        "Lead details could not be found."
      );
    }
    return jsonSuccess(data);
  } catch (error) {
    return handleApiError("/api/dashboard/leads/[id]", error);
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
