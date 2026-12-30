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
  const splits = bill.splits && bill.splits.length > 0 ? bill.splits : bill.split ? [{ id: "split", tableLabel: "", shares: bill.split.shares }] : [];

  return (
    <section className="mt-4 rounded-3xl border border-neutral-200 px-5 py-5">
      <h2 className="text-sm font-semibold">{table ? "Table running bill" : bill.tableLabel === "Delivery" ? "Delivery bill" : "Takeaway bill"}</h2>
      <p className="mt-1 text-sm text-neutral-500">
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
      <ul className="mt-3 space-y-2 text-sm">
        {bill.orders.map((order) => (
          <li key={order.id} className="flex justify-between gap-3">
            <span>#{order.id}</span>
            <span>{formatRupee(order.total)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 space-y-1 border-t border-neutral-200 pt-3 text-sm">
        <p className="flex justify-between"><span>Items</span><span>{formatRupee(bill.subtotal)}</span></p>
        {bill.discount > 0 ? <p className="flex justify-between"><span>Discount</span><span>-{formatRupee(bill.discount)}</span></p> : null}
        {bill.taxAmount > 0 ? <p className="flex justify-between"><span>GST</span><span>{formatRupee(bill.taxAmount)}</span></p> : null}
        {splits.map((split) => (
          <ul key={split.id} className="space-y-1">
            {split.tableLabel ? <li className="font-semibold">{split.tableLabel}</li> : null}
            {split.shares.map((share) => (
              <li key={`${split.id}-${share.id}`} className="flex justify-between">
                <span>
                  {share.label}
                  {share.paid ? ` · paid${share.paidMethod ? ` · ${share.paidMethod}` : ""}` : ""}
                </span>
                <span>{formatRupee(share.amount)}</span>
              </li>
            ))}
          </ul>
        ))}
        {bill.collected ? <p className="flex justify-between"><span>Paid shares</span><span>-{formatRupee(bill.collected)}</span></p> : null}
        <p className="flex justify-between font-semibold"><span>To pay</span><span>{formatRupee(bill.remaining ?? bill.total)}</span></p>
      </div>
    </section>
  );
}
