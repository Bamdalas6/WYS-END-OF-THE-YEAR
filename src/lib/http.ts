import "server-only";
import { NextResponse } from "next/server";
import { ConfigError } from "./supabase";

export function json<T>(body: T, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function error(message: string, status: number): NextResponse {
  return json({ error: message }, status);
}

/** Read a JSON body safely, with a size cap. */
export async function readJson(req: Request, maxBytes = 16 * 1024): Promise<Record<string, unknown> | null> {
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > maxBytes) return null;
  try {
    const text = await req.text();
    if (text.length > maxBytes) return null;
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Map known database exceptions to friendly messages. */
const DB_MESSAGES: Record<string, [string, number]> = {
  INVALID_RANGE: ["Enter a valid range: start must be 1 or more and not greater than end.", 400],
  NUMBER_TOO_LARGE: ["Numbers must be 1,000,000 or less.", 400],
  RANGE_TOO_LARGE: ["A single range can contain at most 10,000 numbers.", 400],
  TOO_MANY_PARTICIPANTS: ["The lottery can hold at most 10,000 participants.", 400],
  STALE_DRAW: ["Another draw was just made. The screen has been refreshed — try again if needed.", 409],
  NOT_PARTICIPANT: ["That number is not registered.", 409],
  ALREADY_WON: ["That number has already won.", 409],
};

export function handleError(err: unknown): NextResponse {
  if (err instanceof ConfigError) {
    console.error("[config]", err.message);
    return error(`Server is not configured: ${err.message}`, 500);
  }
  const message =
    err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "";
  for (const [code, [text, status]] of Object.entries(DB_MESSAGES)) {
    if (message.includes(code)) return error(text, status);
  }
  console.error("[api]", err);
  return error("Something went wrong on the server. Please try again.", 500);
}

export function isInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}
