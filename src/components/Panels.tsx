"use client";

import { useMemo } from "react";
import { summariseRanges } from "@/lib/ranges";
import type { Draw } from "@/lib/types";
import { TrophyIcon } from "./Icons";

export const cardClass = "rounded-3xl bg-white/80 p-5 shadow-[0_1px_0_rgba(30,28,26,0.04)] ring-1 ring-sand sm:p-6";

export function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="font-display text-xl font-semibold">{children}</h2>
      {aside}
    </div>
  );
}

export function StatsBar({ total, remaining, winners }: { total: number; remaining: number; winners: number }) {
  const stats = [
    { label: "Participants", value: total },
    { label: "Remaining", value: remaining },
    { label: "Winners", value: winners },
  ];
  return (
    <div className="grid grid-cols-3 gap-3">
      {stats.map((s) => (
        <div key={s.label} className="rounded-2xl bg-white/80 px-3 py-4 text-center ring-1 ring-sand">
          <div className="font-display text-3xl font-semibold tabular sm:text-4xl">{s.value}</div>
          <div className="mt-1 text-[0.7rem] font-bold tracking-[0.14em] text-gold-deep uppercase">{s.label}</div>
        </div>
      ))}
    </div>
  );
}

export function WinnerHistory({ draws }: { draws: Draw[] }) {
  const ordered = useMemo(() => [...draws].reverse(), [draws]);
  return (
    <section className={cardClass} aria-labelledby="history-title">
      <SectionTitle aside={<span className="text-sm text-muted">{draws.length} drawn</span>}>
        <span id="history-title">Winners</span>
      </SectionTitle>
      {ordered.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-2 py-6 text-center text-sm text-muted">
          <TrophyIcon className="size-8 text-gold" />
          No winners yet. Winners appear here in draw order.
        </div>
      ) : (
        <ol className="scroll-thin mt-4 max-h-[22rem] space-y-2 overflow-y-auto pr-1">
          {ordered.map((d, i) => (
            <li
              key={d.drawOrder}
              className={`flex items-center gap-4 rounded-2xl px-4 py-3 ${
                i === 0 ? "animate-rise bg-charcoal text-cream" : "bg-cream ring-1 ring-sand"
              }`}
            >
              <span
                className={`w-16 shrink-0 text-xs font-bold tracking-wider uppercase ${
                  i === 0 ? "text-gold-light" : "text-gold-deep"
                }`}
              >
                Draw {d.drawOrder}
              </span>
              <span
                className={`flex-1 font-display text-3xl font-semibold tabular ${i === 0 ? "text-gold-gradient" : ""}`}
              >
                {d.ticket}
              </span>
              <time className={`text-xs ${i === 0 ? "text-cream/60" : "text-muted"}`} dateTime={d.createdAt}>
                {new Date(d.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function ParticipantGrid({
  participants,
  winners,
  isAdmin,
  onLogin,
}: {
  participants: number[];
  winners: Map<number, number>;
  isAdmin: boolean;
  onLogin: () => void;
}) {
  const ranges = useMemo(() => summariseRanges(participants), [participants]);
  return (
    <section className={cardClass} aria-labelledby="participants-title">
      <SectionTitle aside={<span className="text-sm text-muted">{participants.length} registered</span>}>
        <span id="participants-title">Participants</span>
      </SectionTitle>
      {participants.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-gold/40 bg-cream px-6 py-10 text-center">
          <p className="font-medium">No participant numbers yet.</p>
          <p className="mt-1 text-sm text-muted">
            {isAdmin
              ? "Use “Add participants” to register the number range handed out at the event."
              : "Log in as admin to register the number range handed out at the event."}
          </p>
          {!isAdmin && (
            <button
              type="button"
              onClick={onLogin}
              className="mt-4 rounded-full bg-charcoal px-5 py-2.5 text-sm font-bold text-cream hover:bg-charcoal-3"
            >
              Admin log in
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-muted">
            <span>
              Ranges: <span className="font-semibold text-charcoal">{ranges}</span>
            </span>
            <span className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded bg-cream ring-1 ring-sand" /> Eligible
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded bg-gold" /> Winner
              </span>
            </span>
          </div>
          <ul className="scroll-thin mt-2 grid max-h-[26rem] pt-2 grid-cols-[repeat(auto-fill,minmax(3.4rem,1fr))] gap-2 overflow-y-auto pr-1">
            {participants.map((n) => {
              const order = winners.get(n);
              const won = order !== undefined;
              return (
                <li
                  key={n}
                  title={won ? `Winner — draw ${order}` : `Number ${n}`}
                  className={`relative flex h-11 items-center justify-center rounded-xl text-sm font-bold tabular transition ${
                    won ? "bg-gold text-charcoal shadow-sm" : "bg-cream text-charcoal/80 ring-1 ring-sand"
                  }`}
                >
                  {n}
                  {won && (
                    <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-charcoal text-[0.6rem] text-gold-light">
                      {order}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
