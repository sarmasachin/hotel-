"use client";

import { useEffect, useState } from "react";
import {
  restaurantBillShareNote,
  restaurantBillText,
  tableShareAmounts,
  tableShareOrders,
  whatsappBillHref,
  type ShareBillOrder,
} from "@/lib/restaurant-bill-share";
import { safeReadJson } from "@/lib/app-error";

type ShareOrder = ShareBillOrder & {
  email?: string;
  table?: string | null;
  paid?: boolean;
};

export function GuestBillShare({
  slug,
  restaurantName,
  gstin,
  order,
}: {
  slug: string;
  restaurantName: string;
  gstin: string;
  order: ShareOrder;
}) {
  const [email, setEmail] = useState(order.email || "");
  const [message, setMessage] = useState("");
  const [shareOrders, setShareOrders] = useState<ShareBillOrder[]>([order]);
  const [shareNote, setShareNote] = useState("");

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const orderResponse = await fetch(`/api/orders?slug=${encodeURIComponent(slug)}&id=${encodeURIComponent(order.id)}`, { cache: "no-store" });
        const orderData = orderResponse.ok ? ((await orderResponse.json()) as { ok?: boolean; order?: ShareOrder }) : null;
        const tableQuery = order.table ? `&table=${encodeURIComponent(order.table)}` : "";
        const billResponse = await fetch(`/api/orders/bill?slug=${encodeURIComponent(slug)}${tableQuery}&id=${encodeURIComponent(order.id)}`, { cache: "no-store" });
        const data = billResponse.ok
          ? ((await billResponse.json()) as {
              ok?: boolean;
              tableLabel?: string;
              orders?: ShareBillOrder[];
              collected?: number;
              remaining?: number;
              orderCollected?: number;
              orderRemaining?: number;
              splits?: { tableLabel: string; shares: { label: string; amount: number; paid: boolean; paidMethod?: string | null }[] }[];
            })
          : null;
        if (stop || !data?.ok) return;
        const current = orderData?.ok && orderData.order ? { ...order, ...orderData.order } : order;
        setShareOrders(tableShareOrders(current.paid === true, current.table || order.table, current, data));
        const shares = (data.splits || []).flatMap((split) => split.shares.map((share) => ({ ...share, label: `${split.tableLabel} ${share.label}` })));
        const amounts = tableShareAmounts(current.paid === true, current.table || order.table, current.total, data);
        setShareNote(restaurantBillShareNote(shares, amounts.collected, amounts.remaining));
      } catch {
        /* Keep the last share note if the poll fails. */
      }
    }
    void load();
    const tick = window.setInterval(() => void load(), 4000);
    return () => {
      stop = true;
      window.clearInterval(tick);
    };
  }, [order, slug]);

  const text = [restaurantBillText(restaurantName, gstin, shareOrders), shareNote].filter(Boolean).join("\n");

  async function sendMail() {
    setMessage("");
    try {
      const response = await fetch("/api/orders/bill-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, id: order.id, phone: order.phone, email }),
      });
      const data = await safeReadJson<object>(response);
      setMessage(data?.ok ? `Bill sent to ${email}.` : data?.error || "Couldn't send the bill. Please try again.");
    } catch {
      setMessage("No internet connection. Please check your connection and try again.");
    }
  }

  return (
    <section className="mt-4 rounded-3xl border border-neutral-200 px-5 py-5">
      <h2 className="text-sm font-semibold">Send bill</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={whatsappBillHref(order.phone, text)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-4 text-sm font-semibold"
        >
          WhatsApp bill
        </a>
      </div>
      <label className="mt-3 block text-sm text-neutral-600">
        Gmail bill
        <input
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          type="email"
          className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900"
        />
      </label>
      <button type="button" onClick={() => void sendMail()} className="mt-2 h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold">
        Send Gmail bill
      </button>
      {message ? <p className="mt-2 text-sm text-neutral-600">{message}</p> : null}
    </section>
  );
}
