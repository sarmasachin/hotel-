"use client";

import { formatHotelRupee } from "@/lib/demo-hotel";
import type { KitchenStatus } from "@/lib/cart-storage";
import { orderSlaInfo } from "@/components/hotel/hotel-orders-utils";
import { orderSourceOf, type ServiceOrder } from "@/components/hotel/HotelOwnerOrderCard";
import { IconPrinter } from "@/components/hotel/HotelOwnerBillsIcons";

const COLUMNS: {
  status: KitchenStatus;
  title: string;
  hint: string;
  next?: KitchenStatus;
  cta?: string;
  ctaCls: string;
  dotCls: string;
}[] = [
  { status: "received", title: "New received", hint: "Start prep", next: "preparing", cta: "Start preparing", ctaCls: "ho-ord-cta", dotCls: "bg-amber-500" },
  { status: "preparing", title: "Preparing", hint: "In kitchen", next: "ready", cta: "Mark ready", ctaCls: "ho-ord-cta is-prep", dotCls: "bg-indigo-500" },
  { status: "ready", title: "Ready to serve", hint: "Wait pickup", next: "served", cta: "Mark served", ctaCls: "ho-ord-cta is-ready", dotCls: "bg-emerald-500" },
];

export function HotelOwnerOrdersBoard({
  orders,
  now,
  busyId,
  onPatch,
  onPrintKot,
}: {
  orders: ServiceOrder[];
  now: number;
  busyId: string;
  onPatch: (body: Record<string, unknown>, busyKey: string, fallbackError: string) => void;
  onPrintKot: (order: ServiceOrder) => void;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {COLUMNS.map((col) => {
        const items = orders.filter((o) => o.kitchen === col.status);
        return (
          <section key={col.status} className="ho-ord-board-col">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${col.dotCls}`} aria-hidden />
                <div>
                  <h3 className="text-sm font-bold text-[#13162b]">{col.title}</h3>
                  <p className="text-[11px] text-[#8b93a7]">{col.hint}</p>
                </div>
              </div>
              <span className="inline-flex min-w-[26px] items-center justify-center rounded-full bg-[#13162b] px-2 py-0.5 text-xs font-extrabold tabular-nums text-white">
                {items.length}
              </span>
            </div>

            {items.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#d8dfef] bg-white/70 px-3 py-8 text-center text-xs text-[#94a3b8]">
                No tickets here
              </p>
            ) : (
              <ul className="space-y-3">
                {items.map((order) => {
                  const sla = orderSlaInfo(order.placedAt, order.kitchen, now);
                  const isBusy = busyId === order.id;
                  return (
                    <li key={order.id} className="rounded-2xl border border-[#e4e9f5] bg-white p-4 shadow-sm space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-sm font-extrabold text-[#13162b]">#{order.id}</p>
                          <p className="text-xs font-semibold text-[#475569]">
                            {order.tableLabel} · {orderSourceOf(order)}
                          </p>
                        </div>
                        {sla ? <span className={`ho-ord-sla ${sla.cls}`}>{sla.label}</span> : null}
                      </div>

                      <ul className="space-y-1 border-y border-[#f1f4fa] py-2 text-xs">
                        {order.lines.map((line) => (
                          <li key={line.id} className="flex justify-between gap-2">
                            <span className="font-semibold text-[#1e293b]">
                              <span className="mr-1.5 text-[#6d5efc]">{line.qty}×</span>
                              {line.name}
                            </span>
                            <span className="tabular-nums text-[#64748b]">{formatHotelRupee(line.price * line.qty)}</span>
                          </li>
                        ))}
                      </ul>

                      {order.note ? (
                        <p className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-800">
                          Note: {order.note}
                        </p>
                      ) : null}

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => onPrintKot(order)}
                          aria-label={`Print KOT for ${order.id}`}
                          className="inline-flex h-8 items-center gap-1 rounded-full border border-[#e2e8f0] bg-white px-2.5 text-[11px] font-bold text-[#334155] hover:bg-[#f8fafc]"
                        >
                          <IconPrinter className="h-3.5 w-3.5" />
                          KOT
                        </button>
                        {col.next ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onPatch({ id: order.id, kitchen: col.next }, order.id, "Couldn't update order status.")}
                            className={`${col.ctaCls} !h-8 !px-3.5 !text-[11px] disabled:opacity-60`}
                          >
                            {isBusy ? "…" : col.cta}
                          </button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
