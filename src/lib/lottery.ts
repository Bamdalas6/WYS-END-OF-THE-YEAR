import "server-only";
import { randomInt } from "crypto";
import { db } from "./supabase";
import type { Draw, DrawResponse, LotteryState } from "./types";

export async function getState(): Promise<LotteryState> {
  const { data, error } = await db().rpc("get_state");
  if (error) throw error;
  return data as LotteryState;
}

export async function addRange(start: number, end: number) {
  const { data, error } = await db().rpc("add_ticket_range", { p_start: start, p_end: end });
  if (error) throw error;
  return data as { added: number; skipped: number; total: number };
}

/**
 * Picks a winner with a cryptographically secure RNG (crypto.randomInt) and records it
 * atomically. The database function rejects the draw if another one happened in the
 * meantime (expectedCount mismatch) and can never store the same ticket twice.
 */
export async function drawWinner(expectedCount: number): Promise<DrawResponse> {
  const { data: pool, error: poolError } = await db().rpc("eligible_tickets");
  if (poolError) throw poolError;
  const eligible = (pool ?? []) as number[];
  if (eligible.length === 0) {
    throw new NoEligibleError();
  }
  const ticket = eligible[randomInt(eligible.length)];
  const { data, error } = await db().rpc("record_winner", {
    p_ticket: ticket,
    p_expected_count: expectedCount,
  });
  if (error) throw error;
  return { draw: data as Draw, pool: eligible };
}

export class NoEligibleError extends Error {
  constructor() {
    super("No eligible participants left to draw.");
  }
}

export async function resetLottery(clearParticipants: boolean) {
  const { error } = await db().rpc("reset_lottery", { p_clear_participants: clearParticipants });
  if (error) throw error;
}

export async function updateSettings(patch: { event_name?: string; logo_data?: string | null }) {
  const { error } = await db()
    .from("settings")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) throw error;
}

export async function getLogo(): Promise<string | null> {
  const { data, error } = await db().from("settings").select("logo_data").eq("id", 1).single();
  if (error) throw error;
  return (data?.logo_data as string | null) ?? null;
}
