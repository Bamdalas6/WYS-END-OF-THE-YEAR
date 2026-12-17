import { clearSessionCookie } from "@/lib/auth";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST() {
  const res = json({ ok: true });
  clearSessionCookie(res);
  return res;
}
