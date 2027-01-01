"use client";

import { useEffect, useState } from "react";
import { formatRupee } from "@/lib/format-rupee";

type BillOrder = {
  id: string;
  total: number;
  lines: { name: string; qty: number; price: number }[];
};

type SplitShare = { id: string; label: string; amount: number; paid: boolean; paidMethod?: string | null };

type Bill = {
  billId: string;
  tableLabel?: string;
  orders: BillOrder[];
  subtotal: number;
  taxAmount: number;
  discount: number;
  total: number;
  remaining?: number;
  collected?: number;
  paid: boolean;
  split?: { shares: SplitShare[] } | null;
  splits?: { id: string; tableLabel: string; shares: SplitShare[] }[];
};

export function GuestRunningBill({ slug, table, orderId }: { slug: string; table: string | null; orderId: string }) {
  const [bill, setBill] = useState<Bill | null>(null);

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const tableQuery = table ? `&table=${encodeURIComponent(table)}` : "";
        const response = await fetch(
          `/api/orders/bill?slug=${encodeURIComponent(slug)}${tableQuery}&id=${encodeURIComponent(orderId)}`,
          { cache: "no-store" },
        );
        if (!stop && response.status === 404) {
          setBill(null);
          return;
        }
        const data = (await response.json()) as { ok?: boolean } & Bill;
        if (!stop && response.ok && data.ok) setBill(data);
      } catch {
        /* Keep the last bill if the poll fails. */
      }
    }
    void load();
    const tick = window.setInterval(() => void load(), 4000);
    return () => {
      stop = true;
      window.clearInterval(tick);
    };
  }, [slug, table, orderId]);

  if (!bill) return null;
  const splits =
    bill.splits && bill.splits.length > 0
      ? bill.splits
      : bill.split
        ? [{ id: "split", tableLabel: "", shares: bill.split.shares }]
        : [];

  return (
    <section className="cafe-order-receipt">
      <div className="cafe-order-receipt-head">
        <div>
          <h2 className="cafe-order-receipt-title">
            {table ? "Table running bill" : bill.tableLabel === "Delivery" ? "Delivery bill" : "Takeaway bill"}
          </h2>
          <p className="mt-0.5 text-[12px] text-[#7c6550]">
            {bill.paid
              ? table
                ? "This table bill is settled."
                : bill.tableLabel === "Delivery"
                  ? "This delivery bill is settled."
                  : "This takeaway bill is settled."
              : table
                ? `${bill.orders.length} open order${bill.orders.length === 1 ? "" : "s"} on ${bill.tableLabel || "this table"}.`
                : bill.tableLabel === "Delivery"
                  ? `${bill.orders.length} open delivery order${bill.orders.length === 1 ? "" : "s"}.`
                  : `${bill.orders.length} open takeaway order${bill.orders.length === 1 ? "" : "s"}.`}
          </p>
        </div>
        <span className={`cafe-order-status ${bill.paid ? "is-paid" : ""}`}>
          {bill.paid ? "Settled" : "Open"}
        </span>
      </div>

      <ul className="mt-3 space-y-2 text-[13px]">
        {bill.orders.map((order) => (
          <li key={order.id} className="flex justify-between gap-3 text-[#2d2118]">
            <span className="font-semibold tabular-nums">#{order.id}</span>
            <span className="font-semibold tabular-nums">{formatRupee(order.total)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-3 space-y-1.5 border-t border-dashed border-[#d8c6ae] pt-3 text-[13px] text-[#5b4837]">
        <p className="flex justify-between">
          <span>Items</span>
          <span className="tabular-nums">{formatRupee(bill.subtotal)}</span>
        </p>
        {bill.discount > 0 ? (
          <p className="flex justify-between text-[#1b5a3d]">
            <span>Discount</span>
            <span className="tabular-nums">-{formatRupee(bill.discount)}</span>
          </p>
        ) : null}
        {bill.taxAmount > 0 ? (
          <p className="flex justify-between">
            <span>GST</span>
            <span className="tabular-nums">{formatRupee(bill.taxAmount)}</span>
          </p>
        ) : null}
        {splits.map((split) => (
          <ul key={split.id} className="mt-2 space-y-1 rounded-xl bg-[#f4ece0] p-2.5 text-[12px]">
            {split.tableLabel ? <li className="font-bold text-[#2d2118]">{split.tableLabel}</li> : null}
            {split.shares.map((share) => (
              <li key={`${split.id}-${share.id}`} className="flex justify-between">
                <span>
                  {share.label}
                  {share.paid ? ` · paid${share.paidMethod ? ` · ${share.paidMethod}` : ""}` : ""}
                </span>
                <span className="font-semibold tabular-nums">{formatRupee(share.amount)}</span>
              </li>
            ))}
          </ul>
        ))}
        {bill.collected ? (
          <p className="flex justify-between text-[#1b5a3d]">
            <span>Paid shares</span>
            <span className="tabular-nums">-{formatRupee(bill.collected)}</span>
          </p>
        ) : null}
      </div>

      <p className="cafe-order-receipt-total">
        <span>To pay</span>
        <span>{formatRupee(bill.remaining ?? bill.total)}</span>
      </p>
    </section>
  );
}
