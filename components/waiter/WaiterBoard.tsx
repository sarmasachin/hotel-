"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatRupee } from "@/lib/format-rupee";
import { loginHref } from "@/lib/paths";
import { staffCanOpenBoardSlug, staffHomeForUser } from "@/lib/staff-route-access";
import { startClientPoll } from "@/lib/client-poll";
import { ownerStatusLabel } from "@/lib/owner-status";
import { WaiterFloor, WaiterHeader, waiterLoginGate, type WaiterFloorTable } from "@/components/waiter/WaiterChrome";
import { WaiterOrderPad, type WaiterItem } from "@/components/waiter/WaiterOrderPad";
import type { KitchenStatus } from "@/lib/cart-storage";

type StaffUser = { email: string; role: string; slug: string; name: string; venue?: string };
type OpenOrder = {
  id: string;
  table: string | null;
  tableLabel: string;
  kitchen: string;
  total: number;
  name: string;
  lines: { name: string; qty: number }[];
};

export function WaiterBoard({ slug }: { slug: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [restaurantName, setRestaurantName] = useState("Restaurant");
  const [accepting, setAccepting] = useState(true);
  const [gstPercent, setGstPercent] = useState(0);
  const [tables, setTables] = useState<WaiterFloorTable[]>([]);
  const [items, setItems] = useState<WaiterItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [orders, setOrders] = useState<OpenOrder[]>([]);
  const [table, setTable] = useState("");
  const [error, setError] = useState("");
  const [sentId, setSentId] = useState("");
  const [showOpen, setShowOpen] = useState(false);

  const load = useCallback(async () => {
    const sessionRes = await fetch("/api/staff/session", { cache: "no-store", credentials: "same-origin" });
    if (!sessionRes.ok) {
      setStaff(null);
      setReady(true);
      return;
    }
    const sessionData = (await sessionRes.json()) as { user?: StaffUser };
    if (!sessionData.user) {
      setStaff(null);
      setReady(true);
      return;
    }
    if (!staffCanOpenBoardSlug("waiter", sessionData.user, slug)) {
      router.replace(staffHomeForUser(sessionData.user));
      return;
    }
    setStaff(sessionData.user);
    const query = new URLSearchParams({ slug });
    if (table) query.set("table", table);
    const boardRes = await fetch(`/api/waiter/board?${query.toString()}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const board = (await boardRes.json()) as {
      ok?: boolean;
      error?: string;
      restaurant?: { name: string; acceptingOrders: boolean; gstPercent?: number };
      tables?: WaiterFloorTable[];
      items?: WaiterItem[];
      categories?: string[];
      orders?: OpenOrder[];
    };
    if (!boardRes.ok || !board.ok) {
      setError(board.error || "Could not load waiter screen.");
      setReady(true);
      return;
    }
    setRestaurantName(board.restaurant?.name || "Restaurant");
    setAccepting(board.restaurant?.acceptingOrders !== false);
    setGstPercent(board.restaurant?.gstPercent || 0);
    setTables(board.tables || []);
    setItems(board.items || []);
    setCategories(board.categories || []);
    setOrders(board.orders || []);
    setError("");
    setReady(true);
  }, [router, slug, table]);

  useEffect(() => startClientPoll(load, 4000), [load]);

  async function logout() {
    await fetch("/api/staff/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
    });
    window.location.href = loginHref();
  }

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f4f6fb] text-sm font-semibold text-[#8b93a7]">
        Opening waiter POS…
      </div>
    );
  }
  if (!staff) return waiterLoginGate();
  if (!staffCanOpenBoardSlug("waiter", staff, slug)) return <div className="min-h-dvh bg-[#f4f6fb]" />;

  const selected = tables.find((row) => row.table === table) || null;
  const tableOrders = orders.filter((order) => order.table === table);
  const tableOpenTotal = tableOrders.reduce((sum, order) => sum + order.total, 0);

  function leaveTable() {
    setTable("");
    setSentId("");
    setShowOpen(false);
  }

  return (
    <div className="min-h-dvh bg-[#f4f6fb] text-[#1f2430]">
      <WaiterHeader
        restaurantName={restaurantName}
        staffName={staff.name}
        role={staff.role}
        slug={slug}
        accepting={accepting}
        tableLabel={table ? selected?.label || `Table ${table}` : undefined}
        onBack={table ? leaveTable : undefined}
        onLogout={() => void logout()}
      />
      <div className="mx-auto w-full min-w-0 max-w-6xl px-3 py-3 md:px-6 md:py-5">
        {error ? <p className="mb-3 rounded-2xl border border-[#f6d5d7] bg-[#fdecee] px-4 py-3 text-sm text-[#d1434b]">{error}</p> : null}
        {sentId ? <p className="mb-3 rounded-2xl bg-[#e9fbf3] px-4 py-3 text-sm font-semibold text-[#1f9d63]">Order {sentId} sent to kitchen.</p> : null}
        {!accepting ? <p className="mb-3 rounded-2xl bg-[#fdecee] px-4 py-3 text-sm text-[#d1434b]">Restaurant is closed. New orders are paused.</p> : null}

        {!table ? (
          <WaiterFloor
            tables={tables}
            onPick={(next) => {
              setSentId("");
              setShowOpen(false);
              setTable(next);
            }}
          />
        ) : (
          <div className="space-y-3">
            <div className="hidden items-center justify-between gap-3 rounded-[24px] border border-[#eceef5] bg-white px-5 py-4 shadow-[0_10px_30px_rgba(31,36,48,0.04)] lg:flex">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8b93a7]">Taking order</p>
                <h2 className="mt-1 truncate text-2xl font-semibold tracking-tight">{selected?.label || `Table ${table}`}</h2>
              </div>
              <button type="button" onClick={leaveTable} className="h-11 shrink-0 rounded-full border border-[#eceef5] px-4 text-sm font-semibold">
                All tables
              </button>
            </div>
            {tableOrders.length > 0 ? (
              <section className="rounded-[20px] border border-[#eceef5] bg-white px-3 py-3 shadow-[0_10px_30px_rgba(31,36,48,0.04)] md:px-5">
                <button type="button" onClick={() => setShowOpen((open) => !open)} className="flex h-11 w-full items-center justify-between gap-3 text-left">
                  <span className="text-sm font-semibold">{tableOrders.length} open on this table · {formatRupee(tableOpenTotal)}</span>
                  <span className="text-xs font-semibold text-[#7c5cfc]">{showOpen ? "Hide" : "View"}</span>
                </button>
                {showOpen ? (
                  <ul className="mt-2 space-y-2">
                    {tableOrders.map((order) => (
                      <li key={order.id} className="rounded-2xl bg-[#f8f9fc] px-3 py-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">#{order.id}</span>
                          <span className="font-semibold">{formatRupee(order.total)}</span>
                        </div>
                        <p className="mt-1 text-[#5d6578]">{order.lines.map((line) => `${line.qty}× ${line.name}`).join(", ")}</p>
                        <span className="mt-2 inline-flex rounded-full bg-[#f4f1ff] px-2.5 py-1 text-[11px] font-semibold text-[#7c5cfc]">
                          {ownerStatusLabel((order.kitchen as KitchenStatus) || "received")}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ) : null}
            <WaiterOrderPad
              slug={slug}
              table={table}
              items={items}
              categories={categories}
              gstPercent={gstPercent}
              disabled={!accepting}
              onSent={(orderId) => {
                setSentId(orderId);
                void load();
              }}
            />
          </div>
        )}
      </div>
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
