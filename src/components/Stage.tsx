"use client";

import type { Draw } from "@/lib/types";

export type Phase = "idle" | "rolling" | "revealed";

export const ROLL_DURATION_MS = 10_000;

interface StageProps {
  phase: Phase;
  rollingNumber: number | null;
  activeDraw: Draw | null;
  lastWinner: Draw | null;
  poolSize: number;
  eligibleCount: number;
  totalCount: number;
  rollKey: number;
  busy: boolean;
  onDraw: () => void;
  variant?: "panel" | "presentation";
}

export default function Stage({
  phase,
  rollingNumber,
  activeDraw,
  lastWinner,
  poolSize,
  eligibleCount,
  totalCount,
  rollKey,
  busy,
  onDraw,
  variant = "panel",
}: StageProps) {
  const presentation = variant === "presentation";
  const rolling = phase === "rolling";
  const revealed = phase === "revealed" && activeDraw;
  const drawDisabled = busy || rolling || eligibleCount === 0;

  let label: string;
  if (rolling) label = `Drawing from ${poolSize} ${poolSize === 1 ? "number" : "numbers"}`;
  else if (revealed) label = `Winner · Draw #${activeDraw.drawOrder}`;
  else if (lastWinner) label = `Latest winner · Draw #${lastWinner.drawOrder}`;
  else label = "Ready to draw";

  const numberSize = presentation
    ? "text-[clamp(7rem,34vh,26rem)]"
    : "text-[clamp(5.5rem,19vw,11.5rem)]";
  const boxHeight = presentation ? "h-[clamp(10rem,42vh,32rem)]" : "h-[clamp(9rem,26vw,15rem)]";

  let display: React.ReactNode;
  if (rolling && rollingNumber !== null) {
    display = (
      <span key={`roll-${rollingNumber}`} className="inline-block animate-tick text-gold-gradient">
        {rollingNumber}
      </span>
    );
  } else if (revealed) {
    display = (
      <span
        key={`win-${activeDraw.drawOrder}`}
        className="inline-block text-gold-gradient"
        style={{
          animation:
            "reveal 1100ms cubic-bezier(0.16, 1, 0.3, 1) both, glow 2.4s ease-in-out 1.1s infinite",
        }}
      >
        {activeDraw.ticket}
      </span>
    );
  } else if (lastWinner) {
    display = <span className="inline-block text-gold-gradient opacity-60">{lastWinner.ticket}</span>;
  } else {
    display = <span className="inline-block text-gold/35">?</span>;
  }

  let hint: string | null = null;
  if (totalCount === 0) hint = "Add participant numbers to start the draw.";
  else if (eligibleCount === 0 && !rolling) hint = "Every registered number has won. Add more numbers or reset to continue.";

  return (
    <div
      className={
        presentation
          ? "relative flex w-full flex-1 flex-col items-center justify-center text-charcoal"
          : "stage-bg relative overflow-hidden rounded-[2rem] px-5 pt-6 pb-8 text-charcoal shadow-[0_24px_60px_-30px_rgba(138,103,64,0.35)] ring-1 ring-gold/30 sm:px-10 sm:pt-8"
      }
    >
      {/* Status line */}
      <div className="flex w-full items-center justify-center gap-2.5">
        <span
          className={`size-2 rounded-full ${
            rolling ? "animate-pulse-dot bg-gold" : revealed ? "bg-gold" : "bg-gold/40"
          }`}
        />
        <span
          className={`font-bold tracking-[0.22em] text-gold-deep uppercase ${
            presentation ? "text-[clamp(0.9rem,1.8vh,1.4rem)]" : "text-xs sm:text-sm"
          }`}
        >
          {label}
        </span>
      </div>

      {/* Number */}
      <div className={`relative mt-4 flex w-full items-center justify-center ${boxHeight}`}>
        <div
          className={`pointer-events-none absolute inset-y-0 rounded-[50%] border border-gold/30 ${
            presentation ? "inset-x-[12%]" : "inset-x-[4%] sm:inset-x-[10%]"
          }`}
        />
        {rolling && (
          <div
            className={`rolling-ring pointer-events-none absolute inset-y-0 rounded-[50%] ${
              presentation ? "inset-x-[12%]" : "inset-x-[4%] sm:inset-x-[10%]"
            }`}
          />
        )}
        <div
          className={`relative font-display leading-none font-semibold tabular select-none ${numberSize}`}
          aria-live="polite"
          aria-atomic="true"
        >
          {display}
        </div>
      </div>

      {/* Fixed-height line so the layout does not jump when the winner is revealed */}
      <div className={`mt-3 flex items-center justify-center ${presentation ? "h-[clamp(2rem,5vh,3.6rem)]" : "h-8 sm:h-9"}`}>
        {revealed && (
          <p
            key={`congrats-${activeDraw.drawOrder}`}
            className={`animate-rise text-center font-display text-gold-deep italic ${
              presentation ? "text-[clamp(1.4rem,3.5vh,2.6rem)]" : "text-xl sm:text-2xl"
            }`}
            style={{ animationDelay: "500ms" }}
          >
            Congratulations!
          </p>
        )}
      </div>

      {/* Progress */}
      <div className={`mx-auto mt-3 h-1 w-full overflow-hidden rounded-full bg-charcoal/10 ${presentation ? "max-w-2xl" : "max-w-md"}`}>
        {rolling && (
          <div
            key={rollKey}
            className="progress-bar h-full rounded-full bg-gold"
            style={{ animationDuration: `${ROLL_DURATION_MS}ms` }}
          />
        )}
      </div>

      {/* Draw button */}
      <div className="mt-7 flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={onDraw}
          disabled={drawDisabled}
          className={`rounded-full bg-linear-to-b from-[#dcbf98] to-gold font-extrabold tracking-[0.2em] text-charcoal uppercase shadow-[0_12px_40px_-12px_rgba(192,154,112,0.9)] ring-1 ring-gold-deep/20 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_50px_-12px_rgba(192,154,112,1)] focus-visible:ring-4 focus-visible:ring-gold/50 focus-visible:outline-none active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 ${
            presentation ? "px-14 py-5 text-[clamp(1rem,2.2vh,1.5rem)]" : "px-10 py-4 text-base sm:px-14 sm:text-lg"
          }`}
        >
          {rolling ? "Drawing…" : busy ? "Please wait…" : "Draw Winner"}
        </button>
        {hint && <p className="max-w-sm text-center text-sm text-muted">{hint}</p>}
      </div>
    </div>
  );
}
