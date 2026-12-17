import "server-only";
import { createHash, createHmac, timingSafeEqual } from "crypto";
import type { NextRequest, NextResponse } from "next/server";
import { ConfigError } from "./supabase";

export const SESSION_COOKIE = "gl_admin";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours — long enough for one event

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function adminPassword(): string {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) throw new ConfigError("ADMIN_PASSWORD must be set.");
  return pw;
}

function signingKey(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new ConfigError("SESSION_SECRET must be set to at least 32 characters.");
  }
  // Mixing in the password hash means changing ADMIN_PASSWORD logs every session out.
  return createHash("sha256").update(secret).update(sha256(adminPassword())).digest();
}

/** Constant-time password check. */
export function verifyPassword(input: unknown): boolean {
  const expected = adminPassword();
  if (typeof input !== "string" || input.length === 0 || input.length > 256) return false;
  return timingSafeEqual(sha256(input), sha256(expected));
}

function sign(payload: string): string {
  return createHmac("sha256", signingKey()).update(payload).digest("base64url");
}

export function createSessionToken(): string {
  const expires = Date.now() + SESSION_TTL_SECONDS * 1000;
  const payload = `v1.${expires}`;
  return `${payload}.${sign(payload)}`;
}

export function isValidSessionToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const expires = Number(parts[1]);
  if (!Number.isFinite(expires) || expires < Date.now()) return false;
  const expected = Buffer.from(sign(`${parts[0]}.${parts[1]}`));
  const given = Buffer.from(parts[2]);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function isAdminRequest(req: NextRequest): boolean {
  return isValidSessionToken(req.cookies.get(SESSION_COOKIE)?.value);
}

export function setSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}
