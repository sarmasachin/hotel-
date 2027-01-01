"use client";

import { useEffect } from "react";

export type HoConfirmTone = "danger" | "warn" | "brand";

export function HoConfirmModal({
  open,
  title,
  detail,
  warning,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  detail: string;
  warning?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: HoConfirmTone;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, busy, onCancel]);

  if (!open) return null;

  const accentBar =
    tone === "danger"
      ? "from-red-500 via-rose-500 to-red-600"
      : tone === "warn"
        ? "from-amber-400 via-orange-500 to-amber-500"
        : "from-[#13162b] via-[#342370] to-[#6d5efc]";
  const iconBox =
    tone === "danger"
      ? "bg-red-50 text-red-600 ring-1 ring-red-100"
      : tone === "warn"
        ? "bg-amber-50 text-amber-600 ring-1 ring-amber-100"
        : "bg-[#f3efff] text-[#4f46e5] ring-1 ring-[#ddd6fe]";
  const confirmBtn =
    tone === "danger"
      ? "bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-[0_10px_22px_rgba(225,29,72,0.26)] hover:opacity-95"
      : tone === "warn"
        ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-[0_10px_22px_rgba(245,158,11,0.26)] hover:opacity-95"
        : "bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] text-white shadow-[0_10px_22px_rgba(109,94,252,0.26)] hover:opacity-95";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#13162b]/50 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ho-confirm-title"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-[#e6ebf4] bg-white shadow-[0_26px_70px_rgba(19,22,43,0.28)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={`h-1.5 bg-gradient-to-r ${accentBar}`} />
        <div className="p-6">
          <div className="flex items-start gap-3.5">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${iconBox}`}>
              {tone === "danger" ? (
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M3 6h18" />
                  <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6M14 11v6" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 9v4" />
                  <path d="M12 17h.01" />
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                </svg>
              )}
            </span>
            <div className="min-w-0">
              <h3 id="ho-confirm-title" className="text-lg font-bold tracking-tight text-[#13162b]">
                {title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#64748b]">{detail}</p>
            </div>
          </div>

          {warning ? (
            <p className="mt-4 rounded-xl border border-red-100 bg-red-50/80 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {warning}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap justify-end gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#dbe2ee] bg-white px-4 text-sm font-semibold text-[#334155] transition hover:bg-[#f4f6fb] disabled:opacity-60"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className={`inline-flex h-10 items-center justify-center rounded-xl px-5 text-sm font-semibold transition disabled:opacity-60 ${confirmBtn}`}
            >
              {busy ? "Please wait…" : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
