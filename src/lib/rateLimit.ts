import "server-only";
import type { NextRequest } from "next/server";

/**
 * Small in-memory limiter for failed password attempts. On serverless hosting each
 * instance keeps its own counter, so this slows down guessing rather than stopping
 * it outright — use a long, unique ADMIN_PASSWORD.
 */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 10;
const failures = new Map<string, { count: number; resetAt: number }>();

function clientKey(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0] : req.headers.get("x-real-ip")) ?? "unknown";
}

export function isRateLimited(req: NextRequest): boolean {
  const entry = failures.get(clientKey(req));
  if (!entry) return false;
  if (entry.resetAt < Date.now()) {
    failures.delete(clientKey(req));
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

export function recordFailure(req: NextRequest): void {
  const key = clientKey(req);
  const now = Date.now();
  const entry = failures.get(key);
  if (!entry || entry.resetAt < now) failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
  else entry.count += 1;
}

export function clearFailures(req: NextRequest): void {
  failures.delete(clientKey(req));
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
