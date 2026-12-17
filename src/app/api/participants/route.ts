import type { NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/auth";
import { error, handleError, isInt, json, readJson } from "@/lib/http";
import { addRange } from "@/lib/lottery";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    if (!isAdminRequest(req)) return error("Your admin session has expired. Please log in again.", 401);
    const body = await readJson(req);
    if (!body) return error("Invalid request.", 400);
    const { start, end } = body;
    if (!isInt(start) || !isInt(end)) return error("Start and end must be whole numbers.", 400);
    if (start < 1) return error("Numbers must start at 1 or higher.", 400);
    if (end < start) return error("The end number must be greater than or equal to the start number.", 400);
    if (end > 1_000_000) return error("Numbers must be 1,000,000 or less.", 400);
    if (end - start + 1 > 10_000) return error("A single range can contain at most 10,000 numbers.", 400);
    return json(await addRange(start, end));
  } catch (err) {
    return handleError(err);
  }
}
