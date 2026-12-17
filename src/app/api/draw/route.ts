import type { NextRequest } from "next/server";
import { verifyPassword } from "@/lib/auth";
import { error, handleError, isInt, json, readJson } from "@/lib/http";
import { drawWinner, NoEligibleError } from "@/lib/lottery";
import { clearFailures, isRateLimited, recordFailure, sleep } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/** Every draw requires the admin password, even when an admin session exists. */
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
    const expected = body.expectedCount;
    if (!isInt(expected) || expected < 0) return error("Invalid request.", 400);
    return json(await drawWinner(expected));
  } catch (err) {
    if (err instanceof NoEligibleError) return error(err.message, 409);
    return handleError(err);
  }
}
