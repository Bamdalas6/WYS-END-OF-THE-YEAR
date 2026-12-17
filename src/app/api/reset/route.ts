import type { NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/auth";
import { error, handleError, json, readJson } from "@/lib/http";
import { resetLottery } from "@/lib/lottery";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    if (!isAdminRequest(req)) return error("Your admin session has expired. Please log in again.", 401);
    const body = await readJson(req);
    if (!body) return error("Invalid request.", 400);
    if (body.confirm !== "RESET") return error("Type RESET to confirm.", 400);
    if (body.scope !== "history" && body.scope !== "all") return error("Invalid reset option.", 400);
    await resetLottery(body.scope === "all");
    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
