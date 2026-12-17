"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { LogoutIcon, PlusIcon, UploadIcon } from "./Icons";
import { cardClass, SectionTitle } from "./Panels";

const MAX_LOGO_BYTES = 1024 * 1024;
const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"];

const inputClass =
  "w-full rounded-xl border border-sand bg-white px-3.5 py-2.5 text-base outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/20 disabled:opacity-60";
const labelClass = "block text-xs font-bold tracking-wider text-muted uppercase";

interface AdminPanelProps {
  eventName: string;
  logoUrl: string | null;
  onAddRange: (start: number, end: number) => Promise<boolean>;
  onSaveName: (name: string) => Promise<boolean>;
  onUploadLogo: (dataUrl: string) => Promise<boolean>;
  onRemoveLogo: () => Promise<boolean>;
  onReset: (scope: "history" | "all") => void;
  onLogout: () => void;
  onError: (message: string) => void;
  locked: boolean;
}

export default function AdminPanel(props: AdminPanelProps) {
  return (
    <section className={`${cardClass} space-y-7`} aria-labelledby="admin-title">
      <SectionTitle
        aside={
          <button
            type="button"
            onClick={props.onLogout}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted hover:bg-sand"
          >
            <LogoutIcon className="size-4" /> Log out
          </button>
        }
      >
        <span id="admin-title">Admin</span>
      </SectionTitle>
      <AddRangeForm onAddRange={props.onAddRange} onError={props.onError} locked={props.locked} />
      <Branding {...props} />
      <DangerZone onReset={props.onReset} locked={props.locked} />
    </section>
  );
}

function AddRangeForm({
  onAddRange,
  onError,
  locked,
}: {
  onAddRange: AdminPanelProps["onAddRange"];
  onError: AdminPanelProps["onError"];
  locked: boolean;
}) {
  const [start, setStart] = useState("1");
  const [end, setEnd] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const s = Number(start);
    const en = Number(end);
    if (!start.trim() || !end.trim() || !Number.isInteger(s) || !Number.isInteger(en)) {
      onError("Enter whole numbers for both start and end.");
      return;
    }
    if (s < 1) return onError("Numbers must start at 1 or higher.");
    if (en < s) return onError("The end number must be greater than or equal to the start number.");
    if (en > 1_000_000) return onError("Numbers must be 1,000,000 or less.");
    if (en - s + 1 > 10_000) return onError("A single range can contain at most 10,000 numbers.");
    setBusy(true);
    const ok = await onAddRange(s, en);
    setBusy(false);
    if (ok) {
      setStart(String(en + 1));
      setEnd("");
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h3 className="font-semibold">Add participants</h3>
      <p className="mt-1 text-sm text-muted">
        Register the numbers handed out at the event. You can add more ranges at any time; numbers already registered
        are skipped.
      </p>
      <div className="mt-4 flex items-end gap-3">
        <div className="flex-1">
          <label htmlFor="range-start" className={labelClass}>
            From
          </label>
          <input
            id="range-start"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className={`${inputClass} mt-1.5 tabular`}
            disabled={busy}
            required
          />
        </div>
        <span className="pb-3 text-muted">–</span>
        <div className="flex-1">
          <label htmlFor="range-end" className={labelClass}>
            To
          </label>
          <input
            id="range-end"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            placeholder="e.g. 100"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            className={`${inputClass} mt-1.5 tabular`}
            disabled={busy}
            required
          />
        </div>
      </div>
      <button
        type="submit"
        disabled={busy || locked}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-charcoal px-4 py-3 font-bold text-cream transition hover:bg-charcoal-3 disabled:opacity-50"
      >
        <PlusIcon className="size-4" />
        {busy ? "Adding…" : "Add numbers"}
      </button>
    </form>
  );
}

function Branding({
  eventName,
  logoUrl,
  onSaveName,
  onUploadLogo,
  onRemoveLogo,
  onError,
}: AdminPanelProps) {
  const [name, setName] = useState(eventName);
  const [savingName, setSavingName] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => setName(eventName), [eventName]);

  async function saveName(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 80) return onError("Event name must be 1–80 characters.");
    setSavingName(true);
    await onSaveName(trimmed);
    setSavingName(false);
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) return onError("Logo must be a PNG, JPG, WEBP, GIF or SVG image.");
    if (file.size > MAX_LOGO_BYTES) return onError("Logo must be 1 MB or smaller.");
    setLogoBusy(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      await onUploadLogo(dataUrl);
    } catch {
      onError("Could not read that file.");
    } finally {
      setLogoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="border-t border-sand pt-6">
      <h3 className="font-semibold">Event branding</h3>
      <form onSubmit={saveName} className="mt-3">
        <label htmlFor="event-name" className={labelClass}>
          Event name
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="event-name"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
            disabled={savingName}
          />
          <button
            type="submit"
            disabled={savingName || name.trim() === eventName}
            className="shrink-0 rounded-xl border border-sand px-4 font-semibold hover:bg-sand disabled:opacity-40"
          >
            {savingName ? "Saving…" : "Save"}
          </button>
        </div>
      </form>

      <div className="mt-4">
        <span className={labelClass}>Logo</span>
        <div className="mt-1.5 flex items-center gap-3">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-cream ring-1 ring-sand">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="Current logo" className="max-h-full max-w-full object-contain p-1.5" />
            ) : (
              <span className="text-xs text-muted">None</span>
            )}
          </div>
          <div className="flex flex-1 flex-wrap gap-2">
            <label
              className={`flex cursor-pointer items-center gap-2 rounded-xl border border-sand px-3.5 py-2.5 text-sm font-semibold hover:bg-sand ${
                logoBusy ? "pointer-events-none opacity-50" : ""
              }`}
            >
              <UploadIcon className="size-4" />
              {logoBusy ? "Uploading…" : logoUrl ? "Replace" : "Upload"}
              <input
                ref={fileRef}
                type="file"
                accept={LOGO_TYPES.join(",")}
                className="sr-only"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </label>
            {logoUrl && (
              <button
                type="button"
                disabled={logoBusy}
                onClick={async () => {
                  setLogoBusy(true);
                  await onRemoveLogo();
                  setLogoBusy(false);
                }}
                className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-muted hover:bg-sand disabled:opacity-50"
              >
                Remove
              </button>
            )}
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">PNG, JPG, WEBP, GIF or SVG, up to 1 MB.</p>
      </div>
    </div>
  );
}

function DangerZone({ onReset, locked }: { onReset: AdminPanelProps["onReset"]; locked: boolean }) {
  return (
    <div className="border-t border-sand pt-6">
      <h3 className="font-semibold">Reset</h3>
      <p className="mt-1 text-sm text-muted">Both options ask for confirmation first.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <button
          type="button"
          disabled={locked}
          onClick={() => onReset("history")}
          className="rounded-xl border border-danger/30 px-4 py-2.5 text-sm font-semibold text-danger hover:bg-danger/5 disabled:opacity-40"
        >
          Clear draw history
        </button>
        <button
          type="button"
          disabled={locked}
          onClick={() => onReset("all")}
          className="rounded-xl bg-danger px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-40"
        >
          Reset everything
        </button>
      </div>
    </div>
  );
}
