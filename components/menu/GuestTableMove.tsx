"use client";

import { useEffect, useRef, useState } from "react";
import { writeOrder } from "@/lib/cart-storage";
import { usePlacedOrder } from "@/lib/use-guest-session";

export function GuestTableMove({
  slug,
  table,
  tableLabel,
}: {
  slug: string;
  table: string | null;
  tableLabel: string;
}) {
  const order = usePlacedOrder(slug);
  const [message, setMessage] = useState("");
  const tried = useRef("");

  useEffect(() => {
    if (!table || !order || order.cancelled || order.refunded) return;
    if (!order.table || order.table === table || order.tableLabel === "Takeaway") return;
    const key = `${order.id}:${table}`;
    if (tried.current === key) return;
    tried.current = key;
    let stop = false;
    void fetch("/api/orders/transfer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, id: order.id, table, phone: order.phone }),
    })
      .then(async (response) => {
        const data = (await response.json()) as {
          ok?: boolean;
          error?: string;
          order?: { table?: string | null; tableLabel?: string };
        };
        if (stop) return;
        if (!response.ok || !data.ok || !data.order) {
          setMessage(data.error || "Could not move this order to the new table.");
          return;
        }
        writeOrder(slug, {
          ...order,
          table: data.order.table ?? table,
          tableLabel: data.order.tableLabel || tableLabel,
        });
        setMessage(`Order ${order.id} moved to ${data.order.tableLabel || tableLabel}.`);
      })
      .catch(() => {
        if (!stop) setMessage("No internet connection. Please check your connection and try again.");
      });
    return () => {
      stop = true;
    };
  }, [order, slug, table, tableLabel]);

  if (!message) return null;
  return <p className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">{message}</p>;
}
