"use client";

import { formatRupee } from "@/lib/format-rupee";
import type { ExecutiveStatusSlice, ExecutiveTopItem } from "@/lib/hotel-executive-types";
import { HoPill, orderTone } from "@/components/hotel/HotelOwnerUi";

type RecentOrder = {
  id: string;
  roomLabel: string;
  itemsLabel: string;
  amount: number;
  status: string;
};

function statusLabel(status: string) {
  if (status === "received") return "Pending";
  if (status === "preparing") return "Preparing";
  if (status === "ready") return "Ready";
  if (status === "served") return "Served";
  return status;
}

const SLICE_DOT: Record<ExecutiveStatusSlice["key"], string> = {
  pending: "bg-amber-500",
  preparing: "bg-indigo-500",
  ready: "bg-emerald-500",
  completed: "bg-slate-400",
  cancelled: "bg-red-500",
};

export function HotelOwnerKitchenPulse({
  recentOrders,
  topItems,
  statusSlices,
  peakLabel,
  peakOrders,
  onGoOrders,
  onGoAnalytics,
}: {
  recentOrders: RecentOrder[];
  topItems: ExecutiveTopItem[];
  statusSlices: ExecutiveStatusSlice[];
  peakLabel: string;
  peakOrders: number;
  onGoOrders: () => void;
  onGoAnalytics: () => void;
}) {
  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[1.55fr_1fr]">
      <section className="ho-dash-card min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight text-[#13162b]">Recent room-service orders</h2>
            <p className="mt-0.5 text-xs text-[#8b93a7]">Live kitchen &amp; in-room dining queue.</p>
          </div>
          <div className="flex items-center gap-2">
            {peakLabel && peakOrders > 0 ? (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                Peak: {peakLabel} ({peakOrders})
              </span>
            ) : null}
            <button type="button" onClick={onGoOrders} className="text-xs font-bold text-[#6d5efc] hover:text-[#4f46e5]">
              View all →
            </button>
          </div>
        </div>

        {statusSlices.length > 0 ? (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {statusSlices.map((slice) => (
              <span
                key={slice.key}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#eef1f8] bg-[#f8fafc] px-2.5 py-1 text-[11px] font-semibold text-[#475569]"
              >
                <span className={`h-2 w-2 rounded-full ${SLICE_DOT[slice.key]}`} aria-hidden />
                {slice.label}
                <b className="tabular-nums text-[#13162b]">{slice.count}</b>
              </span>
            ))}
          </div>
        ) : null}

        {recentOrders.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#8b93a7]">No room-service orders yet today.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="ho-table min-w-[500px]">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Room</th>
                  <th>Items</th>
                  <th className="text-right">Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td className="font-bold text-[#13162b]">#{order.id}</td>
                    <td className="font-semibold text-[#334155]">{order.roomLabel}</td>
                    <td className="max-w-[210px] truncate text-xs text-[#64748b]">{order.itemsLabel}</td>
                    <td className="text-right font-bold tabular-nums text-[#13162b]">{formatRupee(order.amount)}</td>
                    <td>
                      <HoPill tone={orderTone(order.status)}>{statusLabel(order.status)}</HoPill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ho-dash-card">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight text-[#13162b]">Top selling items</h2>
            <p className="mt-0.5 text-xs text-[#8b93a7]">Share of room-service demand.</p>
          </div>
          <button type="button" onClick={onGoAnalytics} className="text-xs font-bold text-[#6d5efc] hover:text-[#4f46e5]">
            Analytics →
          </button>
        </div>

        {topItems.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#8b93a7]">No room-service item sales yet.</p>
        ) : (
          <ul className="space-y-3">
            {topItems.slice(0, 4).map((item, idx) => (
              <li key={item.name} className="rounded-2xl border border-[#eef1f8] bg-[#f9faff] p-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#13162b] text-xs font-extrabold text-white">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#13162b]">{item.name}</p>
                    <p className="text-[11px] font-medium text-[#64748b]">{item.qty} sold</p>
                  </div>
                  {item.sales > 0 ? (
                    <span className="text-sm font-bold tabular-nums text-[#13162b]">{formatRupee(item.sales)}</span>
                  ) : null}
                </div>
                <progress className="ho-dash-progress mt-2.5" value={Math.max(4, item.sharePercent || 0)} max={100} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
