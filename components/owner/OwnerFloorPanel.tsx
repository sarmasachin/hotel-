"use client";

import { useCallback, useEffect, useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import { startClientPoll } from "@/lib/client-poll";
import { friendlyAppError, safeReadJson } from "@/lib/app-error";

type FloorTable = {
  table: string;
  label: string;
  busy: boolean;
  unpaid: number;
  waiterPending: boolean;
  billPending: boolean;
  openOrders: number;
  active: boolean;
  mergedLabel?: string;
};

export function OwnerFloorPanel({ slug }: { slug: string }) {
  const [floor, setFloor] = useState<FloorTable[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const response = await fetch(`/api/owner/features?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = await safeReadJson<{ floor?: FloorTable[] }>(response);
    if (!response.ok || !data?.ok) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't load the floor."));
      return;
    }
    setFloor(data.floor || []);
    setError("");
  }, [slug]);

  useEffect(() => startClientPoll(load, 6000), [load]);

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">Floor view</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Busy tables, unpaid amount, and pending waiter calls.</p>
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {floor.map((table) => (
          <article key={table.table} className="rounded-2xl border border-[#eceef5] px-4 py-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">{table.label}</p>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${table.active === false ? "bg-[#fdecee] text-[#d1434b]" : table.busy ? "bg-[#fff6e5] text-[#d09212]" : "bg-[#e9fbf3] text-[#1f9d63]"}`}>
                {table.active === false ? "QR closed" : table.busy ? "Busy" : "Free"}
              </span>
            </div>
            <p className="mt-2 text-sm text-[#8b93a7]">{table.openOrders} open · unpaid {formatRupee(table.unpaid)}</p>
            {table.mergedLabel ? <p className="mt-1 text-sm font-semibold text-[#7c5cfc]">Merged · {table.mergedLabel}</p> : null}
            <p className="mt-1 text-sm text-[#5d6578]">
              {table.waiterPending ? "Waiter call pending" : "No waiter call"}
              {table.billPending ? " · Bill requested" : ""}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
