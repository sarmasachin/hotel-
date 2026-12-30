"use client";

import { formatRupee } from "@/lib/format-rupee";
import type { MenuItem } from "@/lib/demo-menu";
import type { OwnerReport } from "@/lib/owner-reports";
import type { OwnerTab } from "@/components/owner/OwnerShell";

export function OwnerRangeBar({
  from,
  to,
  onFrom,
  onTo,
  onApply,
  onClear,
}: {
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
  onApply: () => void;
  onClear: () => void;
}) {
  return (
    <section className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <label className="text-sm text-[#5d6578]">
        From
        <input type="date" value={from} onChange={(event) => onFrom(event.target.value)} className="mt-1 block h-10 rounded-full border border-neutral-300 px-3 text-sm" />
      </label>
      <label className="text-sm text-[#5d6578]">
        To
        <input type="date" value={to} onChange={(event) => onTo(event.target.value)} className="mt-1 block h-10 rounded-full border border-neutral-300 px-3 text-sm" />
      </label>
      <button type="button" onClick={onApply} className="h-10 rounded-full bg-[#7c5cfc] px-4 text-sm font-semibold text-white">
        Apply dates
      </button>
      <button type="button" onClick={onClear} className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold">
        Clear
      </button>
    </section>
  );
}

export function OwnerHomeAlerts({
  report,
  soldOut,
  onOpen,
}: {
  report: OwnerReport;
  soldOut: MenuItem[];
  onOpen: (tab: OwnerTab) => void;
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Unpaid bills</h2>
          <button type="button" onClick={() => onOpen("cashier")} className="text-sm font-semibold text-[#7c5cfc]">
            Open Cashier →
          </button>
        </div>
        {report.unpaidBills.length === 0 ? (
          <p className="text-sm text-[#8b93a7]">No unpaid bills.</p>
        ) : (
          <ul className="space-y-2">
            {report.unpaidBills.map((bill) => (
              <li key={bill.id} className="flex items-center justify-between gap-3 text-sm">
                <span>#{bill.id} · {bill.tableLabel}</span>
                <span className="font-semibold">{formatRupee(bill.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Sold-out items</h2>
          <button type="button" onClick={() => onOpen("menu")} className="text-sm font-semibold text-[#7c5cfc]">
            Open Menu →
          </button>
        </div>
        {soldOut.length === 0 ? (
          <p className="text-sm text-[#8b93a7]">No sold-out items.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {soldOut.map((item) => (
              <li key={item.id} className="font-semibold">{item.name}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
