"use client";

import { useCallback, useEffect, useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import { startClientPoll } from "@/lib/client-poll";
import type { OwnerTab } from "@/components/owner/OwnerShell";
import { safeReadJson } from "@/lib/app-error";

type LateOrder = { id: string; tableLabel: string; kitchen: string; waitingMin: number; lateByMin: number };
type FloorTable = { table: string; label: string; busy: boolean; unpaid: number; waiterPending: boolean };
type LowStock = { itemId: string; name: string; stock: number; lowAt: number };

export function OwnerHomeOps({ slug, onOpen }: { slug: string; onOpen: (tab: OwnerTab) => void }) {
  const [lateOrders, setLateOrders] = useState<LateOrder[]>([]);
  const [floor, setFloor] = useState<FloorTable[]>([]);
  const [lowStock, setLowStock] = useState<LowStock[]>([]);

  const load = useCallback(async () => {
    const response = await fetch(`/api/owner/features?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = await safeReadJson<{ lateOrders?: LateOrder[];
      floor?: FloorTable[];
      lowStock?: LowStock[]; }>(response);
    if (!response.ok || !data?.ok) return;
    setLateOrders(data.lateOrders || []);
    setFloor(data.floor || []);
    setLowStock(data.lowStock || []);
  }, [slug]);

  useEffect(() => startClientPoll(load, 8000), [load]);

  const busy = floor.filter((table) => table.busy).length;
  const unpaid = floor.reduce((sum, table) => sum + table.unpaid, 0);
  const waiter = floor.filter((table) => table.waiterPending).length;

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Late kitchen orders</h2>
          <button type="button" onClick={() => onOpen("kitchen")} className="text-sm font-semibold text-[#7c5cfc]">
            Kitchen →
          </button>
        </div>
        {lateOrders.length === 0 ? (
          <p className="text-sm text-[#8b93a7]">No late kitchen orders.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {lateOrders.map((order) => (
              <li key={order.id} className="flex items-center justify-between gap-3">
                <span>#{order.id} · {order.tableLabel} · {order.kitchen}</span>
                <span className="font-semibold text-[#d1434b]">{order.waitingMin} min</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Floor</h2>
          <button type="button" onClick={() => onOpen("floor")} className="text-sm font-semibold text-[#7c5cfc]">
            Floor view →
          </button>
        </div>
        <p className="text-sm text-[#5d6578]">{busy} busy · {formatRupee(unpaid)} unpaid · {waiter} waiter calls</p>
        <ul className="mt-3 space-y-2 text-sm">
          {floor.filter((table) => table.busy || table.unpaid > 0 || table.waiterPending).slice(0, 6).map((table) => (
            <li key={table.table} className="flex items-center justify-between gap-3">
              <span>{table.label}{table.waiterPending ? " · waiter" : ""}</span>
              <span className="font-semibold">{table.unpaid ? formatRupee(table.unpaid) : table.busy ? "Busy" : "Free"}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Low stock</h2>
          <button type="button" onClick={() => onOpen("inventory")} className="text-sm font-semibold text-[#7c5cfc]">
            Inventory →
          </button>
        </div>
        {lowStock.length === 0 ? (
          <p className="text-sm text-[#8b93a7]">No low-stock items.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {lowStock.map((item) => (
              <li key={item.itemId} className="flex items-center justify-between gap-3">
                <span>{item.name}</span>
                <span className="font-semibold">{item.stock} left</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
