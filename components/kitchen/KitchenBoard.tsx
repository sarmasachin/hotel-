"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatRupee } from "@/lib/demo-menu";
import type { KitchenStatus } from "@/lib/cart-storage";
import { kitchenTimeline } from "@/lib/cart-storage";
import { loginHref, ownerHref, receptionHref } from "@/lib/paths";

type StaffUser = {
  email: string;
  role: string;
  slug: string;
  name: string;
};

type KitchenOrder = {
  id: string;
  slug: string;
  tableLabel: string;
  pay: "later" | "now";
  claim: boolean;
  paid: boolean;
  kitchen: KitchenStatus;
  placedAt: number;
  updatedAt: number;
  lines: { id: string; name: string; qty: number; price: number }[];
  total: number;
  name: string;
  note: string;
};

type Filter = "active" | "ready" | "served";

const NEXT_STATUS: Partial<Record<KitchenStatus, KitchenStatus>> = {
  received: "preparing",
  preparing: "ready",
  ready: "served",
};

const ACTION_LABEL: Partial<Record<KitchenStatus, string>> = {
  received: "Start preparing",
  preparing: "Mark ready",
  ready: "Mark served",
};

export function KitchenBoard({ slug }: { slug: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [filter, setFilter] = useState<Filter>("active");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [pulse, setPulse] = useState(true);

  const load = useCallback(async () => {
    const sessionRes = await fetch("/api/staff/session", {
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!sessionRes.ok) {
      setStaff(null);
      setReady(true);
      return;
    }
    const sessionData = (await sessionRes.json()) as { user?: StaffUser };
    if (!sessionData.user || sessionData.user.slug !== slug) {
      setStaff(null);
      setReady(true);
      return;
    }
    setStaff(sessionData.user);

    const ordersRes = await fetch(`/api/kitchen/orders?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    if (ordersRes.status === 401) {
      setStaff(null);
      setReady(true);
      return;
    }
    const ordersData = (await ordersRes.json()) as {
      ok?: boolean;
      orders?: KitchenOrder[];
      error?: string;
    };
    if (!ordersRes.ok || !ordersData.ok) {
      setError(ordersData.error || "Could not load kitchen orders.");
      setReady(true);
      return;
    }
    setOrders(ordersData.orders || []);
    setError("");
    setReady(true);
  }, [slug]);

  useEffect(() => {
    void load();
    const tick = window.setInterval(() => {
      setNow(Date.now());
      void load();
    }, 4000);
    return () => window.clearInterval(tick);
  }, [load]);

  useEffect(() => {
    const flash = window.setInterval(() => setPulse((value) => !value), 1100);
    return () => window.clearInterval(flash);
  }, []);

  const visible = useMemo(() => {
    return orders.filter((order) => {
      if (filter === "active") return order.kitchen === "received" || order.kitchen === "preparing";
      if (filter === "ready") return order.kitchen === "ready";
      return order.kitchen === "served";
    });
  }, [orders, filter]);

  const counts = useMemo(
    () => ({
      active: orders.filter((order) => order.kitchen === "received" || order.kitchen === "preparing")
        .length,
      ready: orders.filter((order) => order.kitchen === "ready").length,
      served: orders.filter((order) => order.kitchen === "served").length,
    }),
    [orders],
  );

  async function advance(order: KitchenOrder) {
    const next = NEXT_STATUS[order.kitchen];
    if (!next || busyId) return;
    setBusyId(order.id);
    try {
      const response = await fetch("/api/kitchen/orders", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, id: order.id, kitchen: next }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; order?: KitchenOrder };
      if (!response.ok || !data.ok || !data.order) {
        setError(data.error || "Could not update order.");
      } else {
        setOrders((current) =>
          current.map((entry) => (entry.id === data.order!.id ? data.order! : entry)),
        );
        setError("");
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusyId("");
    }
  }

  async function logout() {
    await fetch("/api/staff/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
    });
    router.replace(loginHref());
  }

  if (!ready) return <div className="min-h-dvh bg-white" />;

  if (!staff) {
    return (
      <div className="min-h-dvh bg-white text-neutral-900">
        <div className="mx-auto w-full max-w-md px-6 py-16 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Kitchen sign-in needed</h1>
          <p className="mt-2 text-sm text-neutral-600">
            Staff must sign in before the live order board opens.
          </p>
          <Link
            href={loginHref()}
            className="mt-8 flex h-12 w-full items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white"
          >
            Go to staff login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-neutral-50 text-neutral-900">
      <div className="mx-auto w-full max-w-3xl px-4 pb-12 pt-5">
        <header className="rounded-3xl border border-neutral-200 bg-white px-5 py-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-neutral-500">Live kitchen</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight">Order board</h1>
              <p className="mt-1 text-sm text-neutral-600">
                {staff.name} · {staff.role} · refreshes every few seconds
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(staff.role === "reception" || staff.role === "owner") && (
                <Link
                  href={receptionHref(slug)}
                  className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-4 text-sm font-semibold"
                >
                  Reception
                </Link>
              )}
              {staff.role === "owner" ? (
                <Link
                  href={ownerHref(slug)}
                  className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-4 text-sm font-semibold"
                >
                  Owner
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => void logout()}
                className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold"
              >
                Sign out
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2" role="tablist" aria-label="Kitchen filters">
            {(
              [
                ["active", "Active", counts.active],
                ["ready", "Ready", counts.ready],
                ["served", "Served", counts.served],
              ] as const
            ).map(([id, label, count]) => {
              const selected = filter === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setFilter(id)}
                  className={`rounded-2xl px-3 py-3 text-sm font-semibold ${
                    selected ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white"
                  }`}
                >
                  {label}
                  <span className={`mt-1 block text-xs ${selected ? "text-neutral-300" : "text-neutral-500"}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </header>

        {error ? (
          <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        {visible.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-dashed border-neutral-300 bg-white px-5 py-14 text-center">
            <p className="text-lg font-semibold">No orders here</p>
            <p className="mt-2 text-sm text-neutral-600">
              When a guest places an order from the table QR, it shows up on this board.
            </p>
          </div>
        ) : (
          <ul className="mt-6 space-y-4">
            {visible.map((order) => {
              const next = NEXT_STATUS[order.kitchen];
              const age = formatElapsed(now - order.placedAt);
              const step = kitchenTimeline.find((entry) => entry.id === order.kitchen);
              const isNew = order.kitchen === "received";
              return (
                <li
                  key={order.id}
                  className="kitchen-fade-up rounded-3xl border border-neutral-200 bg-white px-5 py-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xl font-semibold tracking-tight">{order.id}</p>
                        {isNew ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
                            <span
                              className={`h-1.5 w-1.5 rounded-full bg-amber-500 ${pulse ? "opacity-100" : "opacity-40"}`}
                            />
                            New
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm text-neutral-600">
                        {order.tableLabel} · {order.name} · {age}
                      </p>
                    </div>
                    <span className="inline-flex rounded-full border border-neutral-300 px-3 py-1 text-xs font-semibold">
                      {step?.title || order.kitchen}
                    </span>
                  </div>

                  <ul className="mt-4 space-y-2 text-sm">
                    {order.lines.map((line) => (
                      <li key={line.id} className="flex justify-between gap-3">
                        <span>
                          {line.qty} × {line.name}
                        </span>
                        <span className="text-neutral-600">{formatRupee(line.price * line.qty)}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4">
                    <div className="text-sm text-neutral-600">
                      <p className="font-semibold text-neutral-900">{formatRupee(order.total)}</p>
                      <p>
                        {order.paid
                          ? "Paid · reception confirmed"
                          : order.pay === "later"
                            ? "Pay later · unpaid"
                            : order.claim
                              ? "UPI claimed · confirm at reception"
                              : "Pay now · waiting UPI"}
                      </p>
                      {order.note ? <p className="mt-1">Note: {order.note}</p> : null}
                    </div>
                    {next ? (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void advance(order)}
                        className="h-11 min-w-[10rem] rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-60"
                      >
                        {busyId === order.id ? "Updating…" : ACTION_LABEL[order.kitchen]}
                      </button>
                    ) : (
                      <p className="text-sm font-medium text-neutral-500">Served</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function formatElapsed(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec}s ago`;
  const mins = Math.floor(totalSec / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ${mins % 60}m ago`;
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
