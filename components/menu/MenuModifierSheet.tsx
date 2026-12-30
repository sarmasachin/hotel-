"use client";

import { useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import type { MenuItem } from "@/lib/demo-menu";

export function MenuModifierSheet({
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
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 px-4 pb-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-5">
        <h2 className="text-lg font-semibold">{item.name}</h2>
        <p className="mt-1 text-sm text-neutral-500">Choose add-ons, then add to the order.</p>
        <ul className="mt-4 space-y-2">
          {modifiers.map((modifier) => {
            const on = picked.includes(modifier.id);
            return (
              <li key={modifier.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setPicked((current) => (on ? current.filter((id) => id !== modifier.id) : [...current, modifier.id]))
                  }
                  className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm ${
                    on ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200"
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
          <button type="button" onClick={onClose} className="h-11 flex-1 rounded-full border border-neutral-300 text-sm font-semibold">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onAdd(picked)}
            className="h-11 flex-1 rounded-full bg-neutral-900 text-sm font-semibold text-white"
          >
            Add · {formatRupee(item.price + extra)}
          </button>
        </div>
      </div>
    </div>
  );
}
