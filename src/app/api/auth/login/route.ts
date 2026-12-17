import type { NextRequest } from "next/server";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { error, handleError, json, readJson } from "@/lib/http";
import { clearFailures, isRateLimited, recordFailure, sleep } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    if (isRateLimited(req)) return error("Too many failed attempts. Wait a few minutes and try again.", 429);
    const body = await readJson(req);
    if (!body) return error("Invalid request.", 400);
    if (!verifyPassword(body.password)) {
      recordFailure(req);
      await sleep(600);
      return error("Incorrect password.", 401);
    }
    clearFailures(req);
    const res = json({ ok: true });
    setSessionCookie(res);
    return res;
  } catch (err) {
    return handleError(err);
  }
}
