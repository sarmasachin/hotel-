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

type BillOrder = ShareBillOrder & {
  email?: string;
  table?: string | null;
  paid?: boolean;
};

export function OwnerBillSend({
  slug,
  restaurantName,
  gstin,
  order,
}: {
  slug: string;
  restaurantName: string;
  gstin: string;
  order: BillOrder;
}) {
  const [email, setEmail] = useState(order.email || "");
  const [message, setMessage] = useState("");
  const [shareOrders, setShareOrders] = useState<ShareBillOrder[]>([order]);
  const [shareNote, setShareNote] = useState("");
  const text = [restaurantBillText(restaurantName, gstin, shareOrders), shareNote].filter(Boolean).join("\n");

  const orderId = order.id;
  const orderTable = order.table ?? null;
  const orderPaid = order.paid === true;
  const orderTotal = order.total;

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const tableQuery = orderTable ? `&table=${encodeURIComponent(orderTable)}` : "";
        const response = await fetch(`/api/orders/bill?slug=${encodeURIComponent(slug)}${tableQuery}&id=${encodeURIComponent(orderId)}`, { cache: "no-store" });
        const data = response.ok
          ? ((await response.json()) as {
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
        setShareOrders(tableShareOrders(orderPaid, orderTable, order, data));
        const shares = (data.splits || []).flatMap((split) => split.shares.map((share) => ({ ...share, label: `${split.tableLabel} ${share.label}` })));
        const amounts = tableShareAmounts(orderPaid, orderTable, orderTotal, data);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, orderTable, orderPaid, orderTotal, slug]);

  async function sendMail() {
    setMessage("");
    try {
      const response = await fetch("/api/orders/bill-send", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, id: order.id, email }),
      });
      const data = await safeReadJson<object>(response);
      setMessage(data?.ok ? `Bill sent to ${email}.` : data?.error || "Couldn't send the bill. Please try again.");
    } catch {
      setMessage("No internet connection. Please check your connection and try again.");
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <a
        href={whatsappBillHref(order.phone, text)}
        target="_blank"
        rel="noreferrer"
        className="rounded-full border border-[#eceef5] px-4 py-2 text-sm font-semibold"
      >
        WhatsApp bill
      </a>
      <input
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="Email for bill"
        type="email"
        className="h-10 w-44 rounded-full border border-neutral-300 px-3 text-sm"
      />
      <button type="button" onClick={() => void sendMail()} className="rounded-full border border-[#eceef5] px-4 py-2 text-sm font-semibold">
        Gmail bill
      </button>
      {message ? <span className="text-xs text-[#5d6578]">{message}</span> : null}
    </div>
  );
}

function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}
