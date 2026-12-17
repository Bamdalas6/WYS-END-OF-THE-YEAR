import type { NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/auth";
import { error, handleError, isInt, json, readJson } from "@/lib/http";
import { drawWinner, NoEligibleError } from "@/lib/lottery";

export const dynamic = "force-dynamic";

/** Draws require a logged-in admin session (no password per draw). */
export async function POST(req: NextRequest) {
  try {
    if (!isAdminRequest(req)) return error("Please log in as admin to draw a winner.", 401);
    const body = await readJson(req);
    if (!body) return error("Invalid request.", 400);
    const expected = body.expectedCount;
    if (!isInt(expected) || expected < 0) return error("Invalid request.", 400);
    return json(await drawWinner(expected));
  } catch (err) {
    if (err instanceof NoEligibleError) return error(err.message, 409);
    return handleError(err);
  }
}
