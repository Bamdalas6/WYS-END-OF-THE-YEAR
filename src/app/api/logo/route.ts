import { NextResponse } from "next/server";
import { handleError } from "@/lib/http";
import { getLogo } from "@/lib/lottery";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const logo = await getLogo();
    if (!logo) return new NextResponse(null, { status: 404 });
    const match = /^data:(image\/(?:png|jpeg|webp|gif|svg\+xml));base64,(.+)$/.exec(logo);
    if (!match) return new NextResponse(null, { status: 404 });
    const versioned = new URL(req.url).searchParams.has("v");
    return new NextResponse(new Uint8Array(Buffer.from(match[2], "base64")), {
      headers: {
        "Content-Type": match[1],
        "Cache-Control": versioned ? "public, max-age=31536000, immutable" : "no-store",
        "X-Content-Type-Options": "nosniff",
        // Stops scripts inside an uploaded SVG from running if opened directly.
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch (err) {
    return handleError(err);
  }
}
