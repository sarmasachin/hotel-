"use client";

import { useState } from "react";
import { formatRupee } from "@/lib/format-rupee";

export type WaiterTicketLine = {
  key: string;
  name: string;
  qty: number;
  price: number;
};

export function WaiterTicket({
  lines,
  count,
  subtotal,
  tax,
  total,
  gstPercent,
  guestName,
  phone,
  note,
  error,
  busy,
  disabled,
  sheet,
  onGuestName,
  onPhone,
  onNote,
  onQty,
  onSend,
  onClose,
}: {
  lines: WaiterTicketLine[];
  count: number;
  subtotal: number;
  tax: number;
  total: number;
  gstPercent: number;
  guestName: string;
  phone: string;
  note: string;
  error: string;
  busy: boolean;
  disabled: boolean;
  sheet?: boolean;
  onGuestName: (value: string) => void;
  onPhone: (value: string) => void;
  onNote: (value: string) => void;
  onQty: (key: string, next: number) => void;
  onSend: () => void;
  onClose?: () => void;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const showDetails = !sheet || detailsOpen || Boolean(guestName || phone || note);

  return (
    <div className={sheet ? "flex max-h-[92dvh] flex-col" : ""}>
      <div className={sheet ? "min-h-0 flex-1 overflow-y-auto px-4 pt-4" : ""}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8b93a7]">Ticket</p>
            <h2 className="mt-1 text-lg font-semibold text-[#1f2430]">This order</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#f4f1ff] px-3 py-1 text-xs font-semibold text-[#7c5cfc]">
              {count} {count === 1 ? "item" : "items"}
            </span>
            {sheet && onClose ? (
              <button type="button" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full border border-[#eceef5] text-lg font-semibold text-[#5d6578]">
                ×
              </button>
            ) : null}
          </div>
        </div>
        {lines.length === 0 ? <p className="mt-4 text-sm text-[#8b93a7]">Add dishes from the menu to start this ticket.</p> : null}
        <ul className="mt-4 space-y-3">
          {lines.map((line) => (
            <li key={line.key} className="rounded-2xl bg-[#f8f9fc] px-3 py-3">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-[#1f2430]">{line.name}</p>
                <p className="shrink-0 text-sm font-semibold text-[#1f2430]">{formatRupee(line.price * line.qty)}</p>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <button type="button" onClick={() => onQty(line.key, line.qty - 1)} className="flex h-11 w-11 items-center justify-center rounded-full border border-[#eceef5] bg-white text-lg font-semibold">
                  −
                </button>
                <span className="w-6 text-center text-base font-semibold">{line.qty}</span>
                <button type="button" onClick={() => onQty(line.key, Math.min(20, line.qty + 1))} className="flex h-11 w-11 items-center justify-center rounded-full border border-[#eceef5] bg-white text-lg font-semibold">
                  +
                </button>
              </div>
            </li>
          ))}
        </ul>
        {sheet && !showDetails ? (
          <button type="button" onClick={() => setDetailsOpen(true)} className="mt-4 flex h-11 w-full items-center justify-center rounded-2xl border border-[#eceef5] text-sm font-semibold text-[#5d6578]">
            Add guest name, mobile, or note
          </button>
        ) : (
          <div className="mt-4 grid gap-2">
            <input value={guestName} onChange={(event) => onGuestName(event.target.value)} placeholder="Guest name (optional)" className="h-12 rounded-2xl border border-[#eceef5] bg-[#f8f9fc] px-3 text-base outline-none focus:border-[#7c5cfc]" />
            <input value={phone} onChange={(event) => onPhone(event.target.value)} placeholder="Mobile (optional)" inputMode="tel" className="h-12 rounded-2xl border border-[#eceef5] bg-[#f8f9fc] px-3 text-base outline-none focus:border-[#7c5cfc]" />
            <input value={note} onChange={(event) => onNote(event.target.value)} placeholder="Kitchen note (optional)" className="h-12 rounded-2xl border border-[#eceef5] bg-[#f8f9fc] px-3 text-base outline-none focus:border-[#7c5cfc]" />
          </div>
        )}
        <div className="mt-4 space-y-2 border-t border-[#eceef5] pt-4 text-sm">
          <div className="flex justify-between text-[#5d6578]"><span>Subtotal</span><span>{formatRupee(subtotal)}</span></div>
          <div className="flex justify-between text-[#5d6578]"><span>GST {gstPercent}%</span><span>{formatRupee(tax)}</span></div>
          <div className="flex justify-between text-base font-semibold text-[#1f2430]"><span>Total</span><span>{formatRupee(total)}</span></div>
        </div>
        {error ? <p className="mt-3 text-sm text-[#d1434b]">{error}</p> : null}
        {!sheet ? (
          <button
            type="button"
            disabled={busy || disabled || lines.length === 0}
            onClick={onSend}
            className="mt-4 h-12 w-full rounded-full bg-[#7c5cfc] text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Sending…" : `Send to kitchen · ${formatRupee(total)}`}
          </button>
        ) : (
          <div className="h-3" />
        )}
      </div>
      {sheet ? (
        <div className="border-t border-[#eceef5] bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={busy || disabled || lines.length === 0}
            onClick={onSend}
            className="h-12 w-full rounded-full bg-[#7c5cfc] text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Sending…" : `Send to kitchen · ${formatRupee(total)}`}
          </button>
        </div>
      ) : null}
    </div>
  );
}
