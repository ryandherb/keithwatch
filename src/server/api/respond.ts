/**
 * Shared error handling for the JSON API handlers.
 */
import type { ApiError } from "@shared/types";
import { AniCliError } from "../ani-cli";

/** Turns a thrown error into a JSON error response (or 499 if the browser gave up). */
export function errorResponse(req: Request, err: unknown): Response {
  // The browser cancelled (navigated away, React StrictMode re-running an
  // effect, ...). ani-cli was killed on purpose; nothing to report.
  if (req.signal.aborted) return new Response(null, { status: 499 });
  const status = err instanceof AniCliError ? err.status : 500;
  if (status >= 500) console.error(`${req.method} ${req.url} failed:`, err);
  const message = err instanceof Error ? err.message : String(err);
  return Response.json({ error: message } satisfies ApiError, { status });
}
