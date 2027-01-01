"use client";

import {
  formatBillInr,
  type BillMixBucket,
  type BillPayFilter,
} from "@/components/hotel/hotel-bills-utils";
import { IconWallet } from "@/components/hotel/HotelOwnerBillsIcons";

const DOT_CLASS: Record<BillMixBucket["key"], string> = {
  upi: "bg-indigo-500",
  cash: "bg-emerald-500",
  card: "bg-blue-500",
  split: "bg-amber-500",
};

const METER_CLASS: Record<BillMixBucket["key"], string> = {
  upi: "ho-pay-meter is-upi",
  cash: "ho-pay-meter is-cash",
  card: "ho-pay-meter is-card",
  split: "ho-pay-meter is-split",
};

const SUB_LABEL: Record<BillMixBucket["key"], string> = {
  upi: "QR / GPay / PhonePe",
  cash: "Front desk cash",
  card: "Debit / Credit POS",
  split: "Multi-mode settled",
};

export function HotelOwnerBillsMixBar({
  mix,
  archivedRevenue,
  archivedCount,
  activePayFilter,
  onSelectPayFilter,
}: {
  mix: BillMixBucket[];
  archivedRevenue: number;
  archivedCount: number;
  activePayFilter: BillPayFilter;
  onSelectPayFilter: (next: BillPayFilter) => void;
}) {
  return (
    <section className="ho-bills-mix-card space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#6d5efc]/12 to-[#10b981]/12 text-[#4f46e5]">
            <IconWallet className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#64748b]">
              Collection mix
            </p>
            <p className="text-xs text-[#8b93a7]">
              {archivedCount > 0
                ? `${formatBillInr(archivedRevenue)} settled across ${archivedCount} invoice${archivedCount === 1 ? "" : "s"} · Click a mode to filter`
                : "Settled invoices break down live by UPI, Cash, Card, and Split payment."}
            </p>
          </div>
        </div>
        {activePayFilter !== "all" ? (
          <button
            type="button"
            onClick={() => onSelectPayFilter("all")}
            className="rounded-full border border-[#e2e8f0] bg-white px-3 py-1 text-xs font-semibold text-[#475569] transition hover:bg-[#f8fafc]"
          >
            Clear mode filter
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {mix.map((bucket) => {
          const isActive = activePayFilter === bucket.key;
          return (
            <button
              key={bucket.key}
              type="button"
              onClick={() => onSelectPayFilter(isActive ? "all" : bucket.key)}
              className={`ho-bills-mix-btn ${isActive ? "is-active" : ""}`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[#334155]">
                  <span className={`h-2.5 w-2.5 rounded-full ${DOT_CLASS[bucket.key]}`} />
                  {bucket.label}
                </span>
                <span className="rounded-full bg-[#f1f5f9] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#475569]">
                  {bucket.percent}%
                </span>
              </div>
              <div className="flex w-full items-baseline justify-between gap-2">
                <span className="text-lg font-bold tracking-tight tabular-nums text-[#13162b]">
                  {formatBillInr(bucket.amount)}
                </span>
                <span className="text-[11px] font-medium text-[#8b93a7]">
                  {bucket.count} bill{bucket.count === 1 ? "" : "s"}
                </span>
              </div>
              <progress className={METER_CLASS[bucket.key]} value={bucket.percent} max={100} />
              <span className="text-[11px] text-[#8b93a7]">{SUB_LABEL[bucket.key]}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
