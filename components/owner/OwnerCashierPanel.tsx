"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import type { KitchenStatus } from "@/lib/cart-storage";
import { printRestaurantBill } from "@/lib/restaurant-invoice";
import { startClientPoll } from "@/lib/client-poll";
import { StaffTableMerge } from "@/components/reception/StaffTableMerge";
import { OwnerBillSend } from "@/components/owner/OwnerBillSend";
import { OwnerOrderTransfer } from "@/components/owner/OwnerOrderTransfer";
import { ReceptionSplitBill, type SplitView } from "@/components/reception/ReceptionSplitBill";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type CashierOrder = {
  id: string;
  table: string | null;
  tableLabel: string;
  address?: string;
  subtotal?: number;
  taxAmount?: number;
  discount?: number;
  refunded?: boolean;
  pay: "later" | "now";
  claim: boolean;
  paid: boolean;
  kitchen: KitchenStatus;
  cancelled?: boolean;
  placedAt: number;
  lines: { id: string; name: string; qty: number; price: number }[];
  total: number;
  name: string;
  phone: string;
  note: string;
};

export function OwnerCashierPanel({
  slug,
  restaurantName,
  gstin,
  onChanged,
}: {
  slug: string;
  restaurantName: string;
  gstin: string;
  onChanged: () => void;
}) {
  const [orders, setOrders] = useState<CashierOrder[]>([]);
  const [splits, setSplits] = useState<SplitView[]>([]);
  const [tables, setTables] = useState<{ id: string; label: string }[]>([]);
  const [merges, setMerges] = useState<{ id: string; tables: string[]; label: string }[]>([]);
  const [filter, setFilter] = useState<"unpaid" | "claims" | "paid">("unpaid");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [discountDraft, setDiscountDraft] = useState<Record<string, string>>({});
  const [closeNote, setCloseNote] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/reception/orders?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{
        orders?: CashierOrder[];
        splits?: SplitView[];
        tables?: { id: string; label: string }[];
        merges?: { id: string; tables: string[]; label: string }[];
      }>(response);
      if (!response.ok || !data?.ok) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't load bills."));
        return;
      }
      setOrders(data.orders || []);
      setSplits(data.splits || []);
      setTables(data.tables || []);
      setMerges(data.merges || []);
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err));
    }
  }, [slug]);

  useEffect(() => startClientPoll(load, 4000), [load]);

  const visible = useMemo(() => {
    return orders.filter((order) => {
      if (order.cancelled) return false;
      if (filter === "paid") return order.paid;
      if (filter === "claims") return !order.paid && order.pay === "now" && order.claim;
      return !order.paid;
    });
  }, [orders, filter]);

  const counts = {
    unpaid: orders.filter((order) => !order.cancelled && !order.paid).length,
    claims: orders.filter((order) => !order.cancelled && !order.paid && order.pay === "now" && order.claim).length,
    paid: orders.filter((order) => !order.cancelled && order.paid).length,
  };

  async function runAction(order: CashierOrder, action: "mark_paid" | "reject_claim" | "discount" | "refund", discount?: number) {
    if (busyId) return;
    setBusyId(order.id);
    try {
      const response = await fetch("/api/reception/orders", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, id: order.id, action, discount }),
      });
      const data = await safeReadJson<{ order?: CashierOrder }>(response);
      if (!response.ok || !data?.ok || !data.order) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't update payment."));
      } else {
        setOrders((current) => current.map((entry) => (entry.id === data.order!.id ? data.order! : entry)));
        setError("");
        onChanged();
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">Cashier</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Confirm payment here. Guest cannot mark a bill paid.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            void fetch("/api/owner/ops", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
              body: JSON.stringify({ slug, action: "day_close" }),
            })
              .then(async (response) => {
                const data = (await response.json()) as { ok?: boolean; error?: string; close?: { paidTotal: number; unpaidTotal: number } };
                setCloseNote(data.ok && data.close ? `Day closed. Paid ${formatRupee(data.close.paidTotal)}, unpaid ${formatRupee(data.close.unpaidTotal)}.` : data?.error || "Could not close the day.");
              })
              .catch(() => setCloseNote("No internet connection. Please check your connection and try again."));
          }}
          className="rounded-full border border-[#eceef5] px-4 py-2 text-sm font-semibold"
        >
          Day close
        </button>
      </div>
      {closeNote ? <p className="mt-2 text-sm text-[#5d6578]">{closeNote}</p> : null}
      <div className="mt-4">
        <StaffTableMerge slug={slug} tables={tables} merges={merges} onChanged={() => { void load(); onChanged(); }} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {(
          [
            ["unpaid", "Unpaid", counts.unpaid],
            ["claims", "UPI claims", counts.claims],
            ["paid", "Paid", counts.paid],
          ] as const
        ).map(([id, label, count]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`rounded-xl px-3 py-2 text-sm font-semibold ${
              filter === id ? "bg-[#7c5cfc] text-white" : "bg-[#f4f6fb] text-[#5d6578]"
            }`}
          >
            {label} · {count}
          </button>
        ))}
      </div>
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      <div className="mt-4">
        <ReceptionSplitBill
          slug={slug}
          restaurantName={restaurantName}
          gstin={gstin}
          orders={orders}
          splits={splits}
          merges={merges}
          filter={filter}
          onChanged={() => {
            void load();
            onChanged();
          }}
        />
      </div>
      <div className="mt-4 space-y-3">
        {visible.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#8b93a7]">No bills in this filter.</p>
        ) : (
          visible.map((order) => (
            <article key={order.id} className="rounded-2xl border border-[#eceef5] px-4 py-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">#{order.id}</p>
                  <p className="text-sm text-[#8b93a7]">
                    {order.tableLabel} · {order.name} · {order.phone}
                    {order.address ? <span className="mt-1 block">Deliver to {order.address}</span> : null}
                  </p>
                </div>
                <span className="rounded-full bg-[#f4f6fb] px-2.5 py-1 text-xs font-semibold text-[#5d6578]">
                  {order.refunded ? "Refunded" : order.paid ? "Paid" : order.pay === "later" ? "Pay later" : order.claim ? "UPI claimed" : "Pay now"}
                </span>
              </div>
              <ul className="mt-3 space-y-1 text-sm">
                {order.lines.map((line) => (
                  <li key={line.id} className="flex justify-between gap-3">
                    <span>
                      {line.qty} × {line.name}
                    </span>
                    <span>{formatRupee(line.price * line.qty)}</span>
                  </li>
                ))}
              </ul>
              <OwnerBillSend slug={slug} restaurantName={restaurantName} gstin={gstin} order={order} />
              {!order.paid && !order.refunded && !splits.some((split) => !split.closedAt && split.orderIds.includes(order.id)) ? (
                <div className="mt-2">
                  <OwnerOrderTransfer slug={slug} orderId={order.id} currentTable={order.table} onMoved={() => { void load(); onChanged(); }} />
                </div>
              ) : null}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#eceef5] pt-3">
                <p className="text-sm font-semibold">
                  {formatRupee(order.total)}
                  {order.taxAmount ? ` · GST ${formatRupee(order.taxAmount)}` : ""}
                  {order.discount ? ` · off ${formatRupee(order.discount)}` : ""}
                </p>
                {order.refunded ? (
                  <p className="text-sm font-semibold text-red-600">Refunded</p>
                ) : order.paid ? (
                  <div className="flex flex-wrap gap-2">
                    <p className="text-sm font-semibold text-[#1f9d63]">{cashierSettleNote(splits, order.id)}</p>
                    <button type="button" onClick={() => printRestaurantBill(restaurantName, gstin, [order])} className="rounded-full border border-[#eceef5] px-4 py-2 text-sm font-semibold">
                      Print bill
                    </button>
                    <button type="button" disabled={busyId === order.id} onClick={() => void runAction(order, "refund")} className="rounded-full border border-red-200 px-4 py-2 text-sm font-semibold text-red-600">
                      Refund
                    </button>
                  </div>
                ) : splits.some((split) => !split.closedAt && split.orderIds.includes(order.id)) ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[#7c5cfc]">Split bill · pay shares above</p>
                    <button
                      type="button"
                      onClick={() =>
                        printRestaurantBill(
                          restaurantName,
                          gstin,
                          splits
                            .filter((split) => !split.closedAt && split.orderIds.includes(order.id))
                            .flatMap((split) => orders.filter((entry) => split.orderIds.includes(entry.id))),
                        )
                      }
                      className="rounded-full border border-[#eceef5] px-4 py-2 text-sm font-semibold"
                    >
                      Print bill
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {order.pay === "now" && order.claim ? (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void runAction(order, "reject_claim")}
                        className="rounded-full border border-[#eceef5] px-4 py-2 text-sm font-semibold disabled:opacity-60"
                      >
                        Reject claim
                      </button>
                    ) : null}
                    <input
                      value={discountDraft[order.id] ?? ""}
                      onChange={(event) => setDiscountDraft((current) => ({ ...current, [order.id]: event.target.value }))}
                      placeholder="Discount"
                      type="number"
                      min={0}
                      className="h-10 w-24 rounded-full border border-neutral-300 px-3 text-sm"
                    />
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => void runAction(order, "discount", Number(discountDraft[order.id] || 0))}
                      className="rounded-full border border-[#eceef5] px-4 py-2 text-sm font-semibold"
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        printRestaurantBill(
                          restaurantName,
                          gstin,
                          order.table
                            ? orders.filter(
                                (entry) =>
                                  Boolean(entry.table) &&
                                  (merges.find((merge) => merge.tables.includes(order.table || ""))?.tables || [order.table]).includes(entry.table || "") &&
                                  !entry.cancelled &&
                                  !entry.paid &&
                                  !entry.refunded &&
                                  !splits.some((split) => !split.closedAt && split.orderIds.includes(entry.id)),
                              ).map((entry) => ({
                                ...entry,
                                tableLabel: merges.find((merge) => merge.tables.includes(order.table || ""))?.label || entry.tableLabel,
                              }))
                            : [order],
                        )
                      }
                      className="rounded-full border border-[#eceef5] px-4 py-2 text-sm font-semibold"
                    >
                      Print bill
                    </button>
                    {order.table ? (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => {
                          setBusyId(order.id);
                          void fetch("/api/reception/orders", {
                            method: "PATCH",
                            credentials: "same-origin",
                            headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
                            body: JSON.stringify({ slug, action: "settle_table", table: order.table }),
                          })
                            .then(async (response) => {
                              const data = (await response.json()) as { ok?: boolean; error?: string };
                              if (!response.ok || !data?.ok) setError(friendlyAppError(data?.error, undefined, "Couldn't settle table."));
                              else {
                                await load();
                                onChanged();
                              }
                            })
                            .catch(() => setError("No internet connection. Please check your connection and try again."))
                            .finally(() => setBusyId(""));
                        }}
                        className="rounded-full border border-[#eceef5] px-4 py-2 text-sm font-semibold"
                      >
                        Settle table
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => void runAction(order, "mark_paid")}
                      className="rounded-full bg-[#7c5cfc] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {busyId === order.id ? "Updating…" : order.pay === "now" && order.claim ? "Confirm UPI" : "Mark paid"}
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

function cashierSettleNote(splits: SplitView[], orderId: string) {
  const split = splits.find((entry) => entry.closedAt && entry.orderIds.includes(orderId));
  if (!split) return "Paid";
  return split.shares.map((share) => `${share.label} ${share.paidMethod ? share.paidMethod.toUpperCase() : "paid"}`).join(" · ");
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
