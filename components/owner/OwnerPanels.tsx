"use client";

import { useEffect, useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import type { OwnerReport } from "@/lib/owner-reports";
import { ownerStatusLabel } from "@/lib/owner-status";
import { OwnerQr } from "@/components/owner/OwnerQr";
import { SalesLineChart, StatusDonut } from "@/components/owner/OwnerCharts";
import { OwnerScanCharts, OwnerScanFooter, OwnerScanKpis } from "@/components/owner/OwnerExtraAnalytics";
import { downloadOwnerReport } from "@/lib/owner-export";
import { OwnerOrderTransfer } from "@/components/owner/OwnerOrderTransfer";
import { friendlyAppError, safeReadJson } from "@/lib/app-error";

export function OwnerOrdersPanel({
  slug,
  report,
  onCashier,
  onChanged,
}: {
  slug: string;
  report: OwnerReport;
  onCashier: () => void;
  onChanged: () => void;
}) {
  const [error, setError] = useState("");
  const [splitIds, setSplitIds] = useState<string[]>([]);

  useEffect(() => {
    let stop = false;
    void fetch(`/api/reception/orders?slug=${encodeURIComponent(slug)}`, { cache: "no-store", credentials: "same-origin" })
      .then((response) => response.json())
      .then((data: { splits?: { orderIds: string[]; closedAt?: number | null }[] }) => {
        if (!stop) setSplitIds((data.splits || []).filter((split) => !split.closedAt).flatMap((split) => split.orderIds));
      })
      .catch(() => {});
    return () => {
      stop = true;
    };
  }, [slug, report]);

  async function cancelOrder(id: string) {
    setError("");
    const response = await fetch("/api/owner/orders", {
      method: "PATCH",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
      },
      body: JSON.stringify({ slug, id, action: "cancel" }),
    });
    const data = await safeReadJson<object>(response);
    if (!response.ok || !data?.ok) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't cancel order."));
      return;
    }
    onChanged();
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Orders</h2>
          <p className="text-sm text-[#8b93a7]">Latest table, takeaway, and delivery orders. Payment is confirmed on Cashier.</p>
        </div>
        <button type="button" onClick={onCashier} className="rounded-full bg-[#7c5cfc] px-4 py-2 text-sm font-semibold text-white">
          Open Cashier
        </button>
      </div>
      {error ? <p className="mb-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="text-xs text-[#8b93a7]">
            <tr>
              <th className="pb-3 font-medium">Order ID</th>
              <th className="pb-3 font-medium">Table</th>
              <th className="pb-3 font-medium">Items</th>
              <th className="pb-3 font-medium">Amount</th>
              <th className="pb-3 font-medium">Status</th>
              <th className="pb-3 font-medium">Paid</th>
              <th className="pb-3 font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {report.recentOrders.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-6 text-[#8b93a7]">
                  No orders yet.
                </td>
              </tr>
            ) : (
              report.recentOrders.map((order) => (
                <tr key={order.id} className="border-t border-[#f0f2f7]">
                  <td className="py-3 font-semibold">#{order.id}</td>
                  <td className="py-3">
                    {order.tableLabel}
                    {order.address ? <span className="mt-1 block text-xs text-[#8b93a7]">Deliver to {order.address}</span> : null}
                  </td>
                  <td className="py-3 text-[#5d6578]">{order.itemsLabel}</td>
                  <td className="py-3 font-semibold">{formatRupee(order.amount)}</td>
                  <td className="py-3">{ownerStatusLabel(order.status)}</td>
                  <td className="py-3">{order.refunded ? "Refunded" : order.paid ? "Paid" : "Unpaid"}</td>
                  <td className="py-3">
                    <div className="flex flex-col gap-2">
                      {!order.paid && !order.refunded && order.status !== "cancelled" && order.status !== "served" && !splitIds.includes(order.id) ? (
                        <button type="button" onClick={() => void cancelOrder(order.id)} className="text-sm font-semibold text-red-600">
                          Cancel
                        </button>
                      ) : null}
                      {!order.paid && splitIds.includes(order.id) ? <p className="text-sm font-semibold text-[#7c5cfc]">Split bill</p> : null}
                      {!order.refunded && order.status !== "cancelled" && !splitIds.includes(order.id) ? (
                        <OwnerOrderTransfer slug={slug} orderId={order.id} currentTable={order.table} onMoved={onChanged} />
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function OwnerTablesPanel({ report }: { report: OwnerReport }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">Tables</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">A table stays active while today’s order is not served.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {report.tables.map((table) => (
          <article key={table.table} className="rounded-2xl border border-[#eceef5] px-4 py-4">
            <div className="flex items-center justify-between">
              <p className="font-semibold">{table.label}</p>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${table.busy ? "bg-[#fff6e5] text-[#d09212]" : "bg-[#e9fbf3] text-[#1f9d63]"}`}>
                {table.busy ? "Occupied" : "Free"}
              </span>
            </div>
            <p className="mt-2 text-sm text-[#8b93a7]">{table.openOrders} open orders</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function OwnerQrPanel({
  tables,
  origin,
}: {
  tables: OwnerReport["tables"];
  origin: string;
}) {
  function printCards(tableId?: string) {
    const cards = tables
      .filter((table) => !tableId || table.table === tableId)
      .map((table) => {
        const href = origin ? `${origin}${table.menuUrl}` : table.menuUrl;
        const node = document.getElementById(`qr-${table.table}`);
        return `<article style="break-inside:avoid;padding:16px;text-align:center"><h2>${escapeHtml(table.label)}</h2>${node ? node.innerHTML : ""}<p>${escapeHtml(href)}</p></article>`;
      })
      .join("");
    const popup = window.open("", "_blank", "width=800,height=900");
    if (!popup) return;
    popup.document.write(`<html><head><title>Table QR codes</title></head><body>${cards}</body></html>`);
    popup.document.close();
    popup.focus();
    popup.print();
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">QR Codes</h2>
          <p className="mt-1 text-sm text-[#8b93a7]">Print and stick on each table. Guest scans to open that table’s menu.</p>
        </div>
        <button type="button" onClick={() => printCards()} className="rounded-full bg-[#7c5cfc] px-4 py-2 text-sm font-semibold text-white">
          Print all QR
        </button>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {tables.map((table) => {
          const href = origin ? `${origin}${table.menuUrl}` : table.menuUrl;
          return (
            <article key={table.table} className="rounded-2xl border border-[#eceef5] px-4 py-4 text-center">
              <p className="font-semibold">{table.label}</p>
              <div className="mt-3" id={`qr-${table.table}`}>
                <OwnerQr value={href} label={`Menu QR for ${table.label}`} />
              </div>
              <p className="mt-3 break-all text-xs text-[#8b93a7]">{href}</p>
              <button type="button" onClick={() => printCards(table.table)} className="mt-3 rounded-full border border-neutral-300 px-4 py-2 text-sm font-semibold">
                Print this QR
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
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

export function OwnerAnalyticsPanel({ report }: { report: OwnerReport }) {
  const total = report.statuses.reduce((sum, slice) => sum + slice.count, 0);
  return (
    <div className="space-y-4">
      {report.analytics ? <OwnerScanKpis report={report} /> : null}
      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
          <h2 className="text-lg font-semibold">Analytics</h2>
          <p className="mb-3 text-sm text-[#8b93a7]">Paid sales for the last 7 days</p>
          <SalesLineChart points={report.salesWeek} />
        </section>
        <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
          <h2 className="mb-4 text-lg font-semibold">Today’s order status</h2>
          <StatusDonut slices={report.statuses} total={total} />
        </section>
      </div>
      {report.analytics ? <OwnerScanCharts report={report} /> : null}
      {report.analytics ? <OwnerScanFooter report={report} /> : null}
    </div>
  );
}

export function OwnerReportsPanel({ report }: { report: OwnerReport }) {
  const blocks = [
    ["Today", report.today],
    ["This week", report.week],
    ["This month", report.month],
    ["All time", report.all],
  ] as const;
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => downloadOwnerReport(report)}
          className="rounded-full bg-[#7c5cfc] px-4 py-2 text-sm font-semibold text-white"
        >
          Export Report
        </button>
      </div>
    <div className="grid gap-4 md:grid-cols-2">
      {blocks.map(([label, block]) => (
        <article key={label} className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
          <h2 className="text-lg font-semibold">{label}</h2>
          <p className="mt-3 text-3xl font-bold">{formatRupee(block.salesTotal)}</p>
          <p className="mt-2 text-sm text-[#8b93a7]">
            {block.orders} orders · {block.paidOrders} paid · {formatRupee(block.unpaidTotal)} unpaid
          </p>
        </article>
      ))}
    </div>
    </div>
  );
}

export function OwnerStaffPanel({
  onKitchen,
  onCashier,
}: {
  onKitchen: () => void;
  onCashier: () => void;
}) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">Staff</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Owner can run kitchen and cashier from this dashboard. Staff still have their own logins.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={onKitchen} className="rounded-2xl border border-[#eceef5] px-4 py-4 text-left">
          <p className="font-semibold">Kitchen</p>
          <p className="mt-1 text-sm text-[#8b93a7]">Open kitchen inside this dashboard</p>
        </button>
        <button type="button" onClick={onCashier} className="rounded-2xl border border-[#eceef5] px-4 py-4 text-left">
          <p className="font-semibold">Cashier</p>
          <p className="mt-1 text-sm text-[#8b93a7]">Open billing inside this dashboard</p>
        </button>
      </div>
    </section>
  );
}
