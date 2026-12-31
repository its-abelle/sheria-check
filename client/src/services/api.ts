import type {
  ContentIndex,
  Offense,
  OffenseSummary,
  SourceCheck,
} from "../types";

/** Approved content is deployed as static files next to the app (same origin on web). */
export const CONTENT_BASE = process.env.EXPO_PUBLIC_CONTENT_URL || "/content";
const SAFE_ID = /^[a-z0-9][a-z0-9._-]*$/;
const NOT_FOUND = "This published record could not be found.";
const UNEXPECTED = "The service returned an unexpected response.";
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
/** Abort on unmount and after 15 seconds. Never persist queries or responses. */
export async function fetchStatic<T>(
  path: string,
  isValid: (body: unknown) => body is T,
  signal?: AbortSignal,
): Promise<T> {
  const controller = new AbortController();
  const abort = (): void => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener("abort", abort);
  const timeout = setTimeout(abort, 15000);
  try {
    const response = await fetch(`${CONTENT_BASE}${path}`, {
      signal: controller.signal,
      credentials: "omit",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok)
      throw new ApiError(
        response.status === 404
          ? NOT_FOUND
          : "The service is temporarily unavailable. Please try again.",
        response.status,
      );
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      // A missing file can be answered with the app's HTML page.
      throw new ApiError(UNEXPECTED, 502);
    }
    if (!isValid(body)) throw new ApiError(UNEXPECTED, 502);
    return body;
  } catch (error) {
    if (signal?.aborted) throw error;
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      "Unable to connect. Check your internet connection and try again.",
      0,
    );
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}
function isObject(body: unknown): body is Record<string, unknown> {
  return typeof body === "object" && body !== null && !Array.isArray(body);
}
function isSummary(body: unknown): body is OffenseSummary {
  return (
    isObject(body) &&
    typeof body.id === "string" &&
    typeof body.name === "string" &&
    Array.isArray(body.aliases) &&
    typeof body.citation === "string"
  );
}
function isIndex(body: unknown): body is ContentIndex {
  return (
    isObject(body) &&
    Array.isArray(body.offenses) &&
    body.offenses.every(isSummary)
  );
}
function isOffense(body: unknown): body is Offense {
  return (
    isObject(body) &&
    typeof body.id === "string" &&
    typeof body.name === "string" &&
    typeof body.penalty_text === "string"
  );
}
function isSourceCheck(body: unknown): body is SourceCheck {
  return (
    isObject(body) &&
    (body.checked_at === null || typeof body.checked_at === "string")
  );
}
export async function getContentIndex(
  signal?: AbortSignal,
): Promise<ContentIndex> {
  return fetchStatic("/index.json", isIndex, signal);
}
export async function getOffenseById(
  id: string,
  signal?: AbortSignal,
): Promise<Offense> {
  if (!SAFE_ID.test(id)) throw new ApiError(NOT_FOUND, 404);
  return fetchStatic(`/offenses/${id}.json`, isOffense, signal);
}
export async function getSourceCheck(
  signal?: AbortSignal,
): Promise<SourceCheck> {
  try {
    return await fetchStatic("/source-check.json", isSourceCheck, signal);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404)
      return { checked_at: null };
    throw error;
  }
}
