"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CloseIcon } from "./Icons";

function Modal({
  title,
  onClose,
  busy,
  children,
}: {
  title: string;
  onClose: () => void;
  busy?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, busy]);

  return (
    <div
      className="fixed inset-0 z-[60] flex animate-fade-in items-center justify-center bg-charcoal/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-sm animate-pop-in rounded-2xl bg-cream p-6 text-charcoal shadow-2xl ring-1 ring-gold/30"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="-mr-2 -mt-1 rounded-full p-2 text-muted hover:bg-sand disabled:opacity-40"
            aria-label="Close"
          >
            <CloseIcon className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-sand bg-white px-4 py-3 text-base outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/20";

/** Asks for the admin password. onSubmit resolves to an error message, or null on success. */
export function PasswordModal({
  title,
  description,
  submitLabel,
  onSubmit,
  onClose,
}: {
  title: string;
  description: string;
  submitLabel: string;
  onSubmit: (password: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!password) {
      setError("Enter the admin password.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await onSubmit(password);
    // On success the parent unmounts this modal; only update state on failure.
    if (result) {
      setBusy(false);
      setError(result);
      setPassword("");
      inputRef.current?.focus();
    }
  }

  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <form onSubmit={handleSubmit} className="mt-2">
        <p className="text-sm text-muted">{description}</p>
        <label className="mt-5 block text-xs font-bold tracking-wider text-muted uppercase" htmlFor="admin-password">
          Admin password
        </label>
        <input
          ref={inputRef}
          id="admin-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={`${inputClass} mt-2`}
          disabled={busy}
        />
        {error && (
          <p className="mt-3 text-sm font-medium text-danger" role="alert">
            {error}
          </p>
        )}
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex-1 rounded-xl border border-sand px-4 py-3 font-semibold hover:bg-sand disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="flex-1 rounded-xl bg-charcoal px-4 py-3 font-bold text-cream transition hover:bg-charcoal-3 disabled:opacity-60"
          >
            {busy ? "Checking…" : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Confirmation for destructive actions: the admin must type RESET. */
export function ConfirmModal({
  title,
  message,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<string | null>;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = typed.trim().toUpperCase() === "RESET";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError(null);
    const result = await onConfirm();
    if (result) {
      setBusy(false);
      setError(result);
    }
  }

  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <form onSubmit={handleSubmit} className="mt-2">
        <p className="text-sm text-muted">{message}</p>
        <p className="mt-3 text-sm font-semibold text-danger">This cannot be undone.</p>
        <label className="mt-5 block text-xs font-bold tracking-wider text-muted uppercase" htmlFor="confirm-reset">
          Type RESET to confirm
        </label>
        <input
          id="confirm-reset"
          autoFocus
          autoComplete="off"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          className={`${inputClass} mt-2 tracking-widest uppercase`}
          disabled={busy}
        />
        {error && (
          <p className="mt-3 text-sm font-medium text-danger" role="alert">
            {error}
          </p>
        )}
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex-1 rounded-xl border border-sand px-4 py-3 font-semibold hover:bg-sand disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!ready || busy}
            className="flex-1 rounded-xl bg-danger px-4 py-3 font-bold text-white transition hover:brightness-110 disabled:opacity-40"
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
