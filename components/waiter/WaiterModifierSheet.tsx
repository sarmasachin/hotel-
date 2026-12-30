"use client";

import { useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import type { MenuItem } from "@/lib/demo-menu";

export function WaiterModifierSheet({
  item,
  onClose,
  onAdd,
}: {
  item: MenuItem;
  onClose: () => void;
  onAdd: (modifiers: string[]) => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const modifiers = item.modifiers || [];
  const extra = modifiers.filter((modifier) => picked.includes(modifier.id)).reduce((sum, modifier) => sum + modifier.price, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1f2430]/45 sm:items-center sm:px-4">
      <button type="button" aria-label="Close add-ons" className="absolute inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-t-[28px] bg-white px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_24px_60px_rgba(31,36,48,0.18)] sm:rounded-[28px] sm:p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8b93a7]">Add-ons</p>
        <h2 className="mt-1 text-xl font-semibold text-[#1f2430]">{item.name}</h2>
        <p className="mt-1 text-sm text-[#8b93a7]">Tap extras if needed, then add to the ticket.</p>
        <ul className="mt-4 space-y-2">
          {modifiers.map((modifier) => {
            const on = picked.includes(modifier.id);
            return (
              <li key={modifier.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked((current) => (on ? current.filter((id) => id !== modifier.id) : [...current, modifier.id]))}
                  className={`flex min-h-12 w-full items-center justify-between rounded-2xl border px-4 py-3 text-base font-semibold ${
                    on ? "border-[#7c5cfc] bg-[#7c5cfc] text-white" : "border-[#eceef5] bg-[#f8f9fc] text-[#1f2430]"
                  }`}
                >
                  <span>{modifier.name}</span>
                  <span>{formatRupee(modifier.price)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onClose} className="h-12 flex-1 rounded-full border border-[#eceef5] text-sm font-semibold text-[#1f2430]">
            Cancel
          </button>
          <button type="button" onClick={() => onAdd(picked)} className="h-12 flex-1 rounded-full bg-[#7c5cfc] text-sm font-semibold text-white">
            Add · {formatRupee(item.price + extra)}
          </button>
        </div>
      </div>
    </div>
  );
}
