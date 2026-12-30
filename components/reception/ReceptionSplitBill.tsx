"use client";

import { useMemo, useState } from "react";
import { OpenSplitCard, SplitStarter, type SplitGroup, type SplitOrder, type SplitView } from "@/components/reception/ReceptionSplitBillParts";

export type { SplitOrder, SplitView };

export function ReceptionSplitBill({
  slug,
  restaurantName,
  gstin = "",
  orders,
  splits,
  merges = [],
  onChanged,
  filter = "unpaid",
  query = "",
}: {
  slug: string;
  restaurantName: string;
  gstin?: string;
  orders: SplitOrder[];
  splits: SplitView[];
  merges?: { id: string; tables: string[]; label: string }[];
  onChanged: () => void;
  filter?: "unpaid" | "claims" | "paid";
  query?: string;
}) {
  const [showStarters, setShowStarters] = useState(false);
  const openSplits = splits.filter((split) => !split.closedAt);
  const closedSplits = splits.filter((split) => split.closedAt);
  const groups = useMemo(() => openGroups(orders, openSplits, merges), [orders, openSplits, merges]);
  const needle = query.trim().toLowerCase();
  const visibleOpen =
    filter === "paid" ? [] : openSplits.filter((split) => matchesSplit(split, needle, orders) && (filter !== "claims" || splitHasClaim(split, orders)));
  const visibleClosed = filter === "paid" ? closedSplits.filter((split) => matchesSplit(split, needle, orders)) : [];
  const visibleGroups = filter === "unpaid" ? groups.filter((group) => matchesGroup(group, needle)) : [];
  if (visibleOpen.length === 0 && visibleClosed.length === 0 && visibleGroups.length === 0) return null;

  return (
    <section className="space-y-3">
      {visibleOpen.map((split) => (
        <OpenSplitCard key={split.id} slug={slug} restaurantName={restaurantName} gstin={gstin} split={split} orders={orders} onChanged={onChanged} />
      ))}
      {visibleClosed.map((split) => (
        <OpenSplitCard key={split.id} slug={slug} restaurantName={restaurantName} gstin={gstin} split={split} orders={orders} onChanged={onChanged} />
      ))}
      {visibleGroups.length > 0 ? (
        <div className="rounded-[22px] border border-[#eceef5] bg-white p-4">
          <button type="button" onClick={() => setShowStarters((value) => !value)} className="flex w-full items-center justify-between text-left">
            <span className="font-semibold">Split a bill</span>
            <span className="text-sm text-[#8b93a7]">{visibleGroups.length} unpaid</span>
          </button>
          {showStarters ? (
            <div className="mt-3 space-y-3">
              {visibleGroups.map((group) => (
                <SplitStarter key={group.key} slug={slug} group={group} onChanged={onChanged} />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function matchesSplit(split: SplitView, needle: string, orders: SplitOrder[]) {
  if (!needle) return true;
  const guests = orders
    .filter((order) => split.orderIds.includes(order.id))
    .map((order) => `${order.name || ""} ${order.phone || ""}`)
    .join(" ");
  return `${split.tableLabel} ${split.orderIds.join(" ")} ${guests}`.toLowerCase().includes(needle);
}

function matchesGroup(group: SplitGroup, needle: string) {
  if (!needle) return true;
  return `${group.tableLabel} ${group.orderId} ${group.searchText}`.toLowerCase().includes(needle);
}

function splitHasClaim(split: SplitView, orders: SplitOrder[]) {
  return orders.some((order) => split.orderIds.includes(order.id) && order.pay === "now" && order.claim);
}

function openGroups(orders: SplitOrder[], splits: SplitView[], merges: { id: string; tables: string[]; label: string }[]) {
  const locked = new Set(splits.flatMap((split) => split.orderIds));
  const open = orders.filter((order) => !order.paid && !order.cancelled && !order.refunded && !locked.has(order.id));
  const groups = new Map<string, SplitGroup>();
  for (const order of open) {
    const merge = order.table ? merges.find((entry) => entry.tables.includes(order.table || "")) : undefined;
    const key = merge ? `merge:${merge.id}` : order.table ? `table:${order.table}` : `order:${order.id}`;
    const current = groups.get(key) || {
      key,
      table: order.table,
      tableLabel: merge ? merge.label : order.table ? order.tableLabel : `${order.tableLabel} · #${order.id}`,
      orderId: order.id,
      total: 0,
      lines: [],
      searchText: "",
    };
    current.total += order.total;
    current.searchText = `${current.searchText} ${order.name || ""} ${order.phone || ""}`.trim();
    order.lines.forEach((line, index) => {
      for (let unit = 0; unit < line.qty; unit += 1) {
        current.lines.push({ key: `${order.id}#${index}#${unit}`, label: `1 × ${line.name}` });
      }
    });
    groups.set(key, current);
  }
  return [...groups.values()].filter((group) => group.total > 0);
}
