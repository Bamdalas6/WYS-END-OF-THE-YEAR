"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { celebrate } from "@/lib/confetti";
import type { Draw, DrawResponse, LotteryState } from "@/lib/types";
import AdminPanel from "./AdminPanel";
import { CloseIcon, ExpandIcon, GiftIcon, LockIcon } from "./Icons";
import { ConfirmModal, PasswordModal } from "./Modals";
import { cardClass, ParticipantGrid, StatsBar, WinnerHistory } from "./Panels";
import Stage, { ROLL_DURATION_MS, type Phase } from "./Stage";

const POLL_MS = 3000;
/** Draws made on another device are animated here too if they are at most this old. */
const REMOTE_ANIMATE_MAX_AGE_MS = 45_000;

type ModalState = null | { type: "login"; thenDraw?: boolean } | { type: "reset"; scope: "history" | "all" };
type Toast = { id: number; kind: "success" | "error"; text: string };

async function api<T>(url: string, body?: unknown): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  try {
    const res = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, status: res.status, error: (data as { error?: string }).error ?? `Request failed (${res.status}).` };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, error: "Network error. Check the connection and try again." };
  }
}

const maxOrder = (s: LotteryState) => (s.draws.length ? s.draws[s.draws.length - 1].drawOrder : 0);

export default function LotteryApp({ initialState, initialAdmin }: { initialState: LotteryState; initialAdmin: boolean }) {
  const [state, setState] = useState<LotteryState>(initialState);
  const [isAdmin, setIsAdmin] = useState(initialAdmin);
  const [phase, setPhase] = useState<Phase>("idle");
  const [rollingNumber, setRollingNumber] = useState<number | null>(null);
  const [activeDraw, setActiveDraw] = useState<Draw | null>(null);
  const [hiddenOrder, setHiddenOrder] = useState<number | null>(null);
  const [poolSize, setPoolSize] = useState(0);
  const [rollKey, setRollKey] = useState(0);
  const [modal, setModal] = useState<ModalState>(null);
  const [presenting, setPresenting] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [drawing, setDrawing] = useState(false);
  const drawingRef = useRef(false);

  const stateRef = useRef(state);
  const phaseRef = useRef<Phase>("idle");
  const lastSeenOrder = useRef(maxOrder(initialState));
  const epoch = useRef(0); // bumps on local changes so stale poll responses are ignored
  const timer = useRef<number | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    document.title = `${state.eventName} · Gift Lottery`;
  }, [state.eventName]);

  const notify = useCallback((kind: Toast["kind"], text: string) => {
    setToast({ id: Date.now(), kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.kind === "error" ? 6000 : 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // ---------------------------------------------------------------- animation
  const stopRoll = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const setPhaseBoth = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const startRoll = useCallback(
    (draw: Draw, pool: number[]) => {
      stopRoll();
      const numbers = pool.length > 0 ? pool : [draw.ticket];
      setActiveDraw(draw);
      setHiddenOrder(draw.drawOrder);
      setPoolSize(numbers.length);
      setRollKey((k) => k + 1);
      setPhaseBoth("rolling");

      const started = performance.now();
      let previous: number | null = null;

      const finish = () => {
        timer.current = null;
        setRollingNumber(draw.ticket);
        setHiddenOrder(null);
        setPhaseBoth("revealed");
        celebrate();
      };

      const step = () => {
        const t = (performance.now() - started) / ROLL_DURATION_MS;
        if (t >= 1) return finish();
        let n = numbers[Math.floor(Math.random() * numbers.length)];
        if (numbers.length > 1) {
          while (n === previous) n = numbers[Math.floor(Math.random() * numbers.length)];
        }
        previous = n;
        setRollingNumber(n);
        // Fast at first, slowing down towards the reveal — like a lottery drum settling.
        const delay = 45 + Math.pow(t, 2.4) * 560;
        const remaining = ROLL_DURATION_MS - (performance.now() - started);
        timer.current = window.setTimeout(step, Math.min(delay, Math.max(remaining, 0)));
      };
      step();
    },
    [setPhaseBoth, stopRoll],
  );

  useEffect(() => stopRoll, [stopRoll]);

  // ---------------------------------------------------------------- syncing
  const applyRemoteState = useCallback(
    (s: LotteryState) => {
      const max = maxOrder(s);
      if (max > lastSeenOrder.current) {
        lastSeenOrder.current = max;
        const newest = s.draws[s.draws.length - 1];
        const age = Date.parse(s.serverTime) - Date.parse(newest.createdAt);
        if (phaseRef.current !== "rolling" && age >= 0 && age < REMOTE_ANIMATE_MAX_AGE_MS) {
          const previousWinners = new Set(s.draws.slice(0, -1).map((d) => d.ticket));
          startRoll(newest, s.participants.filter((t) => !previousWinners.has(t)));
        }
      } else if (max < lastSeenOrder.current) {
        // The lottery was reset from another device.
        lastSeenOrder.current = max;
        stopRoll();
        setHiddenOrder(null);
        setActiveDraw(null);
        setPhaseBoth("idle");
      }
      setState(s);
    },
    [setPhaseBoth, startRoll, stopRoll],
  );

  const refresh = useCallback(async () => {
    const startedEpoch = epoch.current;
    const res = await api<LotteryState>("/api/state");
    if (res.ok && startedEpoch === epoch.current) applyRemoteState(res.data);
  }, [applyRemoteState]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, POLL_MS);
    const onVisible = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  // ---------------------------------------------------------------- actions
  const sessionExpired = useCallback(() => {
    setIsAdmin(false);
    notify("error", "Your admin session has expired. Please log in again.");
  }, [notify]);

  /** Starts a draw. Needs an admin session; no password is asked per draw. */
  const performDraw = useCallback(async () => {
    if (drawingRef.current || phaseRef.current === "rolling") return;
    drawingRef.current = true;
    setDrawing(true);
    epoch.current++;
    const res = await api<DrawResponse>("/api/draw", { expectedCount: stateRef.current.draws.length });
    drawingRef.current = false;
    setDrawing(false);
    if (!res.ok) {
      if (res.status === 401) {
        setIsAdmin(false);
        setModal({ type: "login", thenDraw: true });
        return;
      }
      if (res.status === 409) void refresh();
      notify("error", res.error);
      return;
    }
    const { draw, pool } = res.data;
    epoch.current++;
    lastSeenOrder.current = Math.max(lastSeenOrder.current, draw.drawOrder);
    setState((s) => ({ ...s, draws: [...s.draws.filter((d) => d.drawOrder !== draw.drawOrder), draw] }));
    startRoll(draw, pool);
  }, [notify, refresh, startRoll]);

  const login = useCallback(
    async (password: string, thenDraw = false): Promise<string | null> => {
      const res = await api("/api/auth/login", { password });
      if (!res.ok) return res.error;
      setIsAdmin(true);
      setModal(null);
      if (thenDraw) void performDraw();
      else notify("success", "Logged in as admin.");
      return null;
    },
    [notify, performDraw],
  );

  const logout = useCallback(async () => {
    await api("/api/auth/logout", {});
    setIsAdmin(false);
    notify("success", "Logged out.");
  }, [notify]);

  const addRange = useCallback(
    async (start: number, end: number) => {
      epoch.current++;
      const res = await api<{ added: number; skipped: number; total: number }>("/api/participants", { start, end });
      if (!res.ok) {
        if (res.status === 401) sessionExpired();
        else notify("error", res.error);
        return false;
      }
      const { added, skipped } = res.data;
      notify(
        "success",
        added === 0
          ? `All ${skipped} numbers were already registered.`
          : `Added ${added} ${added === 1 ? "number" : "numbers"}${skipped ? ` (${skipped} already registered)` : ""}.`,
      );
      await refresh();
      return true;
    },
    [notify, refresh, sessionExpired],
  );

  const saveSettings = useCallback(
    async (body: Record<string, unknown>, success: string) => {
      const res = await api("/api/settings", body);
      if (!res.ok) {
        if (res.status === 401) sessionExpired();
        else notify("error", res.error);
        return false;
      }
      notify("success", success);
      await refresh();
      return true;
    },
    [notify, refresh, sessionExpired],
  );

  const reset = useCallback(
    async (scope: "history" | "all"): Promise<string | null> => {
      epoch.current++;
      const res = await api("/api/reset", { scope, confirm: "RESET" });
      if (!res.ok) {
        if (res.status === 401) {
          setModal(null);
          sessionExpired();
          return null;
        }
        return res.error;
      }
      stopRoll();
      setHiddenOrder(null);
      setActiveDraw(null);
      setRollingNumber(null);
      setPhaseBoth("idle");
      lastSeenOrder.current = 0;
      setModal(null);
      notify("success", scope === "all" ? "Lottery reset. All numbers and winners cleared." : "Draw history cleared.");
      epoch.current++;
      await refresh();
      return null;
    },
    [notify, refresh, sessionExpired, setPhaseBoth, stopRoll],
  );

  // ---------------------------------------------------------------- presentation mode
  const enterPresentation = useCallback(async () => {
    setPresenting(true);
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      /* Fullscreen not available (e.g. iPhone) — the overlay still fills the screen. */
    }
  }, []);

  const exitPresentation = useCallback(() => {
    setPresenting(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setPresenting(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !modal) exitPresentation();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presenting, modal, exitPresentation]);

  // ---------------------------------------------------------------- derived
  const visibleDraws = useMemo(
    () => (hiddenOrder === null ? state.draws : state.draws.filter((d) => d.drawOrder !== hiddenOrder)),
    [state.draws, hiddenOrder],
  );
  const winnerMap = useMemo(() => new Map(visibleDraws.map((d) => [d.ticket, d.drawOrder])), [visibleDraws]);
  const total = state.participants.length;
  const visibleWinners = visibleDraws.length;
  const eligibleNow = total - state.draws.length;
  const lastWinner = visibleDraws.length ? visibleDraws[visibleDraws.length - 1] : null;
  const logoUrl = state.logoVersion ? `/api/logo?v=${state.logoVersion}` : null;
  const rolling = phase === "rolling";

  const openDraw = () => {
    if (rolling || drawing || eligibleNow === 0) return;
    if (isAdmin) void performDraw();
    else setModal({ type: "login", thenDraw: true });
  };

  const stage = (variant: "panel" | "presentation") => (
    <Stage
      variant={variant}
      phase={phase}
      rollingNumber={rollingNumber}
      activeDraw={activeDraw}
      lastWinner={lastWinner}
      poolSize={poolSize}
      eligibleCount={eligibleNow}
      totalCount={total}
      rollKey={rollKey}
      busy={drawing}
      onDraw={openDraw}
    />
  );

  const logo = (size: string) =>
    logoUrl ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={logoUrl} alt={`${state.eventName} logo`} className={`${size} w-auto object-contain`} />
    ) : (
      <span className="flex aspect-square h-11 items-center justify-center rounded-2xl bg-charcoal text-gold">
        <GiftIcon className="size-6" />
      </span>
    );

  return (
    <>
      {!presenting && (
        <div className="mx-auto max-w-7xl px-4 pt-5 pb-12 sm:px-6 lg:px-8">
          {/* Header */}
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3.5">
              {logo("h-12 max-w-[10rem]")}
              <div className="min-w-0">
                <p className="text-[0.7rem] font-bold tracking-[0.2em] text-gold-deep uppercase">Gift Lottery</p>
                <h1 className="truncate font-display text-2xl font-semibold sm:text-3xl">{state.eventName}</h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={enterPresentation}
                className="flex items-center gap-2 rounded-full bg-charcoal px-4 py-2.5 text-sm font-bold text-cream transition hover:bg-charcoal-3"
              >
                <ExpandIcon className="size-4" />
                <span className="hidden sm:inline">Presentation mode</span>
                <span className="sm:hidden">Present</span>
              </button>
              {!isAdmin && (
                <button
                  type="button"
                  onClick={() => setModal({ type: "login" })}
                  className="flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold ring-1 ring-sand transition hover:bg-sand"
                >
                  <LockIcon className="size-4" /> Admin
                </button>
              )}
            </div>
          </header>

          <main className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              {stage("panel")}
              <ParticipantGrid
                participants={state.participants}
                winners={winnerMap}
                isAdmin={isAdmin}
                onLogin={() => setModal({ type: "login" })}
              />
            </div>
            <aside className="space-y-6 lg:col-span-4">
              <StatsBar total={total} remaining={total - visibleWinners} winners={visibleWinners} />
              <WinnerHistory draws={visibleDraws} />
              {isAdmin ? (
                <AdminPanel
                  eventName={state.eventName}
                  logoUrl={logoUrl}
                  locked={rolling}
                  onAddRange={addRange}
                  onSaveName={(name) => saveSettings({ eventName: name }, "Event name saved.")}
                  onUploadLogo={(dataUrl) => saveSettings({ logo: dataUrl }, "Logo updated.")}
                  onRemoveLogo={() => saveSettings({ removeLogo: true }, "Logo removed.")}
                  onReset={(scope) => setModal({ type: "reset", scope })}
                  onLogout={logout}
                  onError={(m) => notify("error", m)}
                />
              ) : (
                <div className={`${cardClass} text-sm text-muted`}>
                  <p>
                    Log in as admin to draw winners, add numbers, change branding or reset. You only need to log in
                    once per device.
                  </p>
                  <button
                    type="button"
                    onClick={() => setModal({ type: "login" })}
                    className="mt-4 flex items-center gap-2 rounded-full bg-charcoal px-4 py-2.5 font-bold text-cream hover:bg-charcoal-3"
                  >
                    <LockIcon className="size-4" /> Admin log in
                  </button>
                </div>
              )}
            </aside>
          </main>
        </div>
      )}

      {presenting && (
        <div className="stage-bg fixed inset-0 z-40 flex flex-col overflow-hidden px-6 py-6 text-cream sm:px-10">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              {logoUrl && logo("h-[clamp(3rem,8vh,6rem)] max-w-[30vw]")}
              <h1 className="truncate font-display text-[clamp(1.4rem,4vh,3rem)] font-semibold">{state.eventName}</h1>
            </div>
            <button
              type="button"
              onClick={exitPresentation}
              className="flex shrink-0 items-center gap-2 rounded-full bg-cream/10 px-4 py-2 text-sm font-semibold text-cream/80 ring-1 ring-cream/15 hover:bg-cream/20"
            >
              <CloseIcon className="size-4" /> Exit
            </button>
          </div>

          {stage("presentation")}

          <div className="mt-4 flex flex-col items-center gap-3">
            <div className="flex gap-6 text-[clamp(0.8rem,1.6vh,1.1rem)] text-cream/60">
              <span>
                <b className="text-cream tabular">{total}</b> participants
              </span>
              <span>
                <b className="text-cream tabular">{total - visibleWinners}</b> remaining
              </span>
              <span>
                <b className="text-cream tabular">{visibleWinners}</b> winners
              </span>
            </div>
            {visibleDraws.length > 0 && (
              <div className="flex max-w-full flex-wrap justify-center gap-2">
                {[...visibleDraws]
                  .reverse()
                  .slice(0, 12)
                  .map((d) => (
                    <span
                      key={d.drawOrder}
                      className="rounded-full bg-cream/8 px-3.5 py-1.5 text-[clamp(0.85rem,1.7vh,1.2rem)] ring-1 ring-gold/25"
                    >
                      <span className="text-gold-light/70">#{d.drawOrder}</span>{" "}
                      <b className="font-display tabular">{d.ticket}</b>
                    </span>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {modal?.type === "login" && (
        <PasswordModal
          title="Admin log in"
          description={
            modal.thenDraw
              ? "Log in once to run the draw. You won't be asked again on this device for the rest of the event."
              : "Log in to draw winners, add participant numbers, change branding and reset the lottery."
          }
          submitLabel={modal.thenDraw ? "Log in and draw" : "Log in"}
          onSubmit={(pw) => login(pw, modal.thenDraw)}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "reset" && (
        <ConfirmModal
          title={modal.scope === "all" ? "Reset everything?" : "Clear draw history?"}
          message={
            modal.scope === "all"
              ? `This deletes all ${total} participant numbers and all ${state.draws.length} winners.`
              : `This deletes all ${state.draws.length} winners. Participant numbers stay registered and every number becomes eligible again.`
          }
          confirmLabel={modal.scope === "all" ? "Reset everything" : "Clear history"}
          onConfirm={() => reset(modal.scope)}
          onClose={() => setModal(null)}
        />
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[70] flex justify-center px-4">
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto max-w-md animate-pop-in rounded-2xl px-5 py-3 text-sm font-semibold shadow-xl ${
              toast.kind === "error" ? "bg-danger text-white" : "bg-charcoal text-cream ring-1 ring-gold/30"
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </>
  );
}
