import { ApiError } from "@/lib/http/errors";

/**
 * Text for a failed admin action. A rule the server enforced on purpose (4xx, e.g. "user still
 * owns an organization") is shown as written; anything else gets the generic fallback so an
 * internal failure never leaks into the interface.
 */
export function adminErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.message) {
    return error.message;
  }
  return fallback;
}
