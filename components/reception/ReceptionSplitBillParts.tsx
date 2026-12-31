"use client";

import { useRef, useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import { printRestaurantBill } from "@/lib/restaurant-invoice";
import { printSplitShare, shareItemLabels } from "@/lib/restaurant-split-print";
import { paidMethodLabel, readBrowserCookie, type PaidMethod } from "@/components/reception/reception-ui";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

export type SplitOrder = {
  id: string;
  table: string | null;
  tableLabel: string;
  name?: string;
  phone?: string;
  paid: boolean;
  cancelled?: boolean;
  refunded?: boolean;
  pay?: "later" | "now";
  claim?: boolean;
  total: number;
  subtotal?: number;
  taxAmount?: number;
  discount?: number;
  lines: { name: string; qty: number; price: number }[];
};

export type SplitView = {
  id: string;
  table: string | null;
  tableLabel: string;
  orderIds: string[];
  mode: "equal" | "items";
  total: number;
  closedAt?: number | null;
  shares: { id: string; label: string; amount: number; lineKeys: string[]; paid: boolean; paidMethod: PaidMethod | null }[];
};

export type SplitGroup = {
  key: string;
  table: string | null;
  tableLabel: string;
  orderId: string;
  total: number;
  lines: { key: string; label: string }[];
  searchText: string;
};

const METHODS: PaidMethod[] = ["cash", "upi", "card"];

export function SplitStarter({ slug, group, onChanged }: { slug: string; group: SplitGroup; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [parts, setParts] = useState(2);
  const [mode, setMode] = useState<"equal" | "items">("equal");
  const [assignments, setAssignments] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  async function create() {
    if (busyRef.current) return;
    if (!Number.isInteger(parts) || parts < 2 || parts > 6) {
      setError("Split between 2 and 6 guests.");
      return;
    }
    if (mode === "items" && group.lines.some((line) => assignments[line.key] === undefined)) {
      setError("Assign every item to a guest.");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/reception/orders", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({
          slug,
          action: "split_create",
          table: group.table,
          id: group.orderId,
          parts,
          mode,
          assignments,
        }),
      });
      const data = await safeReadJson<object>(response);
      if (!response.ok || !data?.ok) setError(friendlyAppError(data?.error, undefined, "Couldn't split this bill."));
      else {
        setOpen(false);
        onChanged();
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <article className="rounded-[22px] border border-[#eceef5] bg-[#f8f9fc] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">{group.tableLabel}</p>
          <p className="text-sm text-[#8b93a7]">Unpaid {formatRupee(group.total)}</p>
        </div>
        <button type="button" onClick={() => setOpen((value) => !value)} className="h-11 rounded-full border border-[#eceef5] bg-white px-4 text-sm font-semibold">
          Split bill
        </button>
      </div>
      {open ? (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">
            <label className="text-sm font-semibold">
              Guests
              <input
                type="number"
                min={2}
                max={6}
                value={parts}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  const safe = Number.isFinite(next) ? Math.min(6, Math.max(2, Math.round(next))) : 2;
                  setParts(safe);
                  setAssignments((current) =>
                    Object.fromEntries(Object.entries(current).filter(([, guest]) => guest < safe)),
                  );
                }}
                className="ml-2 h-11 w-16 rounded-2xl border border-[#eceef5] px-3"
              />
            </label>
            <button type="button" onClick={() => setMode("equal")} className={`h-11 rounded-full px-4 text-sm font-semibold ${mode === "equal" ? "bg-[#7c5cfc] text-white" : "border border-[#eceef5] bg-white"}`}>
              Equal
            </button>
            <button type="button" onClick={() => setMode("items")} className={`h-11 rounded-full px-4 text-sm font-semibold ${mode === "items" ? "bg-[#7c5cfc] text-white" : "border border-[#eceef5] bg-white"}`}>
              By item
            </button>
          </div>
          {mode === "items"
            ? group.lines.map((line) => (
                <label key={line.key} className="flex items-center justify-between gap-3 text-sm">
                  <span>{line.label}</span>
                  <select
                    value={assignments[line.key] ?? ""}
                    onChange={(event) => {
                      const raw = event.target.value;
                      setAssignments((current) => {
                        const next = { ...current };
                        if (raw === "") delete next[line.key];
                        else next[line.key] = Number(raw);
                        return next;
                      });
                    }}
                    className="h-11 rounded-2xl border border-[#eceef5] px-3"
                  >
                    <option value="">Guest</option>
                    {Array.from({ length: parts }, (_, index) => (
                      <option key={index} value={index}>
                        Guest {index + 1}
                      </option>
                    ))}
                  </select>
                </label>
              ))
            : null}
          {error ? <p className="text-sm text-[#d1434b]">{error}</p> : null}
          <button type="button" disabled={busy} onClick={() => void create()} className="h-11 rounded-full bg-[#7c5cfc] px-4 text-sm font-semibold text-white disabled:opacity-60">
            {busy ? "Splitting…" : "Create split"}
          </button>
        </div>
      ) : null}
    </article>
  );
}

export function OpenSplitCard({
  slug,
  restaurantName,
  gstin,
  split,
  orders,
  onChanged,
}: {
  slug: string;
  restaurantName: string;
  gstin: string;
  split: SplitView;
  orders: SplitOrder[];
  onChanged: () => void;
}) {
  const [methods, setMethods] = useState<Record<string, PaidMethod | "">>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const busyRef = useRef(false);
  const paidCount = split.shares.filter((share) => share.paid).length;
  const closed = Boolean(split.closedAt);
  const splitOrders = orders.filter((order) => split.orderIds.includes(order.id));

  async function send(body: Record<string, unknown>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(String(body.shareId || body.action));
    setError("");
    try {
      const response = await fetch("/api/reception/orders", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, ...body }),
      });
      const data = await safeReadJson<object>(response);
      if (!response.ok || !data?.ok) setError(friendlyAppError(data?.error, undefined, "Couldn't update split bill."));
      else onChanged();
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      busyRef.current = false;
      setBusy("");
    }
  }

  return (
    <article className="rounded-[22px] border border-[#eceef5] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{split.tableLabel} split</p>
          <p className="text-sm text-[#8b93a7]">
            {paidCount}/{split.shares.length} shares paid · {formatRupee(split.total)}
            {closed ? " · Settled" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              printRestaurantBill(
                restaurantName,
                gstin,
                splitOrders.map((order) => ({
                  id: order.id,
                  tableLabel: split.tableLabel,
                  name: order.name || "Guest",
                  phone: order.phone || "",
                  lines: order.lines,
                  subtotal: order.subtotal,
                  taxAmount: order.taxAmount,
                  discount: order.discount,
                  total: order.total,
                })),
              )
            }
            className="h-11 rounded-full border border-[#eceef5] px-4 text-sm font-semibold"
          >
            Print bill
          </button>
          {!closed && paidCount === 0 ? (
            <button type="button" disabled={Boolean(busy)} onClick={() => void send({ action: "split_cancel", splitId: split.id })} className="h-11 rounded-full border border-[#eceef5] px-4 text-sm font-semibold">
              Cancel split
            </button>
          ) : null}
        </div>
      </div>
      <ul className="mt-3 space-y-3">
        {split.shares.map((share) => (
          <li key={share.id} className="rounded-2xl bg-[#f8f9fc] px-3 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">
                {share.label} · {formatRupee(share.amount)}
                {share.paid && share.paidMethod ? ` · ${paidMethodLabel(share.paidMethod)}` : ""}
              </p>
              <button
                type="button"
                onClick={() => printSplitShare(restaurantName, split.tableLabel, split.total, share, splitOrders, gstin)}
                className="h-10 rounded-full border border-[#eceef5] bg-white px-3 text-sm font-semibold"
              >
                Print share
              </button>
            </div>
            {share.lineKeys.length > 0 ? (
              <p className="mt-1 text-sm text-[#5d6578]">{shareItemLabels(share.lineKeys, splitOrders).join(", ")}</p>
            ) : null}
            {share.paid ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-[#1f9d63]">Paid</p>
                {!closed ? (
                  <button type="button" disabled={Boolean(busy)} onClick={() => void send({ action: "split_unpay", splitId: split.id, shareId: share.id })} className="h-10 rounded-full border border-[#eceef5] bg-white px-3 text-sm font-semibold">
                    Undo paid
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {METHODS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setMethods((current) => ({ ...current, [share.id]: method }))}
                    className={`h-10 rounded-full px-3 text-sm font-semibold ${methods[share.id] === method ? "bg-[#7c5cfc] text-white" : "border border-[#eceef5] bg-white"}`}
                  >
                    {paidMethodLabel(method)}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    const method = methods[share.id];
                    if (!method) {
                      setError("Choose how this share was paid.");
                      return;
                    }
                    void send({ action: "split_pay", splitId: split.id, shareId: share.id, method });
                  }}
                  className="h-10 rounded-full bg-[#7c5cfc] px-3 text-sm font-semibold text-white disabled:opacity-60"
                >
                  Mark share paid
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {error ? <p className="mt-2 text-sm text-[#d1434b]">{error}</p> : null}
    </article>
  );
}
