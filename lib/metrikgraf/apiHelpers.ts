import { ApiError } from "@/lib/api/types";
import { fail } from "@/lib/api/wrappers";
import { logger } from "@/lib/logger";
import { RepoError } from "@/lib/metrikgraf/cadastros/repo";
import { OrgNaoOperanteError } from "@/lib/organizacao/operante";

export function handleMgRepoError(err: unknown, requestId: string, fallbackMessage: string) {
  if (err instanceof OrgNaoOperanteError) {
    return fail("org_suspended", err.message, 403, { requestId });
  }
  if (err instanceof ApiError) {
    if (err.status >= 500) {
      logger.error("mg: api error 5xx", { requestId, code: err.code, error: err.message });
    }
    return fail(err.code, err.message, err.status, {
      requestId,
      ...(err.details ? { details: err.details as Record<string, unknown> } : {}),
    });
  }
  if (err instanceof RepoError) {
    if (err.status >= 500) {
      logger.error("mg: repo error 5xx", { requestId, code: err.code, error: err.message });
    }
    return fail(err.code, err.message, err.status, { requestId });
  }
  const message = err instanceof Error ? err.message : fallbackMessage;
  logger.error("mg: unhandled repo error", {
    requestId,
    error: message,
    stack: err instanceof Error ? err.stack?.slice(0, 600) : undefined,
  });
  return fail("internal_error", message, 500, { requestId });
}
