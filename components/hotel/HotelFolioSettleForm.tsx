"use client";

import { useState } from "react";
import { HoConfirmModal } from "@/components/hotel/HoConfirmModal";
import { formatHotelRupee } from "@/lib/demo-hotel";

export function HotelFolioSettleForm({
  roomLabel,
  remaining,
  remainingLabel,
  busy,
  onSettle,
}: {
  roomLabel: string;
  remaining: number;
  remainingLabel: string;
  busy: boolean;
  onSettle: (payload: {
    method: "cash" | "upi" | "card" | "split";
    splitPayments?: { method: "cash" | "upi" | "card"; amount: number }[];
  }) => void;
}) {
  const [method, setMethod] = useState<"cash" | "upi" | "card" | "split">("upi");
  const [cashAmt, setCashAmt] = useState("");
  const [upiAmt, setUpiAmt] = useState("");
  const [cardAmt, setCardAmt] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const splitSum =
    (Math.round(Number(cashAmt || 0)) || 0) +
    (Math.round(Number(upiAmt || 0)) || 0) +
    (Math.round(Number(cardAmt || 0)) || 0);
  const splitParts = (
    [
      { method: "cash" as const, amount: Math.round(Number(cashAmt || 0)) || 0 },
      { method: "upi" as const, amount: Math.round(Number(upiAmt || 0)) || 0 },
      { method: "card" as const, amount: Math.round(Number(cardAmt || 0)) || 0 },
    ]
  ).filter((part) => part.amount > 0);

  const splitInvalid = method === "split" && (splitParts.length < 2 || splitSum !== remaining);

  return (
    <div className="mt-4 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-medium text-neutral-700">
          Settle method
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as "cash" | "upi" | "card" | "split")}
            className="mt-1 h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
          >
            <option value="upi">UPI</option>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="split">Split (Cash + UPI + Card)</option>
          </select>
        </label>
        <div className="flex items-end">
          <button
            type="button"
            disabled={busy || splitInvalid}
            onClick={() => setConfirmOpen(true)}
            className="h-10 w-full rounded-full bg-emerald-700 px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            Settle bill
          </button>
        </div>
      </div>
      {method === "split" ? (
        <div className="grid gap-2 rounded-xl border border-neutral-200 bg-white p-3 sm:grid-cols-3">
          <label className="block text-xs text-neutral-700">
            Cash (₹)
            <input value={cashAmt} onChange={(e) => setCashAmt(e.target.value)} inputMode="numeric" className="mt-1 h-9 w-full rounded-lg border border-neutral-300 px-2 text-sm" />
          </label>
          <label className="block text-xs text-neutral-700">
            UPI (₹)
            <input value={upiAmt} onChange={(e) => setUpiAmt(e.target.value)} inputMode="numeric" className="mt-1 h-9 w-full rounded-lg border border-neutral-300 px-2 text-sm" />
          </label>
          <label className="block text-xs text-neutral-700">
            Card (₹)
            <input value={cardAmt} onChange={(e) => setCardAmt(e.target.value)} inputMode="numeric" className="mt-1 h-9 w-full rounded-lg border border-neutral-300 px-2 text-sm" />
          </label>
          <p className={`text-xs sm:col-span-3 ${splitInvalid ? "text-red-700" : "text-emerald-700"}`}>
            Total entered: {formatHotelRupee(splitSum)} / Remaining: {remainingLabel} (use at least 2 methods)
          </p>
        </div>
      ) : null}
      <HoConfirmModal
        open={confirmOpen}
        title={`Settle bill for ${roomLabel}?`}
        detail={`Remaining balance ${remainingLabel} will be recorded via ${method === "split" ? "split payment" : method.toUpperCase()}.`}
        confirmLabel="Confirm settle"
        tone="warn"
        busy={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          onSettle(method === "split" ? { method: "split", splitPayments: splitParts } : { method });
        }}
      />
    </div>
  );
}
