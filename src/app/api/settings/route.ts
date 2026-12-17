import type { NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/auth";
import { error, handleError, json, readJson } from "@/lib/http";
import { updateSettings } from "@/lib/lottery";

export const dynamic = "force-dynamic";

const MAX_LOGO_BYTES = 1024 * 1024; // 1 MB
const LOGO_PATTERN = /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/;

export async function POST(req: NextRequest) {
  try {
    if (!isAdminRequest(req)) return error("Your admin session has expired. Please log in again.", 401);
    const body = await readJson(req, Math.ceil(MAX_LOGO_BYTES * 1.4) + 4096);
    if (!body) return error("Invalid request, or the logo is larger than 1 MB.", 400);

    const patch: { event_name?: string; logo_data?: string | null } = {};

    if (body.eventName !== undefined) {
      if (typeof body.eventName !== "string") return error("Invalid event name.", 400);
      const name = body.eventName.trim().replace(/\s+/g, " ");
      if (name.length < 1 || name.length > 80) return error("Event name must be 1–80 characters.", 400);
      patch.event_name = name;
    }

    if (body.removeLogo === true) {
      patch.logo_data = null;
    } else if (body.logo !== undefined) {
      if (typeof body.logo !== "string" || !LOGO_PATTERN.test(body.logo)) {
        return error("Logo must be a PNG, JPG, WEBP, GIF or SVG image.", 400);
      }
      const base64 = body.logo.slice(body.logo.indexOf(",") + 1);
      if (Buffer.byteLength(base64, "base64") > MAX_LOGO_BYTES) return error("Logo must be 1 MB or smaller.", 400);
      patch.logo_data = body.logo;
    }

    if (Object.keys(patch).length === 0) return error("Nothing to update.", 400);
    await updateSettings(patch);
    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
