"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatHotelRupee } from "@/lib/demo-hotel";
import type { KitchenStatus } from "@/lib/cart-storage";
import { kitchenTimeline } from "@/lib/cart-storage";
import { frontDeskHref, hotelOwnerHref, loginHref } from "@/lib/paths";

type StaffUser = {
  email: string;
  role: string;
  slug: string;
  name: string;
  venue?: string;
};

type ServiceOrder = {
  id: string;
  slug: string;
  tableLabel: string;
  kitchen: KitchenStatus;
  placedAt: number;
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

export function RoomServiceBoard({ slug }: { slug: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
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
    if (sessionData.user.venue === "restaurant") {
      router.replace(`/kitchen?slug=${encodeURIComponent(slug)}`);
      return;
    }
    if (sessionData.user.venue !== "hotel") {
      setReady(true);
      return;
    }

    const ordersRes = await fetch(`/api/room-service/orders?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    if (ordersRes.status === 401 || ordersRes.status === 403) {
      setError(ordersRes.status === 403 ? "Room service access required." : "Sign in required.");
      setReady(true);
      return;
    }
    const ordersData = (await ordersRes.json()) as {
      ok?: boolean;
      orders?: ServiceOrder[];
      error?: string;
    };
    if (!ordersRes.ok || !ordersData.ok) {
      setError(ordersData.error || "Could not load room service orders.");
      setReady(true);
      return;
    }
    setOrders(ordersData.orders || []);
    setError("");
    setReady(true);
  }, [router, slug]);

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
      active: orders.filter((o) => o.kitchen === "received" || o.kitchen === "preparing").length,
      ready: orders.filter((o) => o.kitchen === "ready").length,
      served: orders.filter((o) => o.kitchen === "served").length,
    }),
    [orders],
  );

  async function advance(order: ServiceOrder) {
    const next = NEXT_STATUS[order.kitchen];
    if (!next || busyId) return;
    setBusyId(order.id);
    try {
      const response = await fetch("/api/room-service/orders", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, id: order.id, kitchen: next }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string; order?: ServiceOrder };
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
      <Gate
        title="Room service sign-in needed"
        detail="Sign in with the hotel room service account to open the live board."
        href={loginHref()}
        action="Go to staff login"
      />
    );
  }

  if (staff.venue !== "hotel") {
    return (
      <Gate
        title="Hotel room service only"
        detail="Restaurant kitchen staff use the restaurant kitchen board."
        href={loginHref()}
        action="Back to staff login"
      />
    );
  }

  return (
    <div className="min-h-dvh bg-neutral-50 text-neutral-900">
      <div className="mx-auto w-full max-w-3xl px-4 pb-12 pt-5">
        <header className="rounded-3xl border border-neutral-200 bg-white px-5 py-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-neutral-500">Live room service</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight">Order board</h1>
              <p className="mt-1 text-sm text-neutral-600">
                {staff.name} · charged to room · refreshes every few seconds
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(staff.role === "reception" || staff.role === "owner") && (
                <Link
                  href={frontDeskHref(slug)}
                  className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-4 text-sm font-semibold"
                >
                  Front desk
                </Link>
              )}
              {staff.role === "owner" ? (
                <Link
                  href={hotelOwnerHref(slug)}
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

          <div className="mt-5 grid grid-cols-3 gap-2" role="tablist" aria-label="Room service filters">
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
              When a guest places room service from the door QR, it shows up on this board.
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
                  className="rounded-3xl border border-neutral-200 bg-white px-5 py-5 shadow-sm"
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
                        {order.tableLabel} · {maskName(order.name)} · {age}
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
                        <span className="text-neutral-600">
                          {formatHotelRupee(line.price * line.qty)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4">
                    <div className="text-sm text-neutral-600">
                      <p className="font-semibold text-neutral-900">{formatHotelRupee(order.total)}</p>
                      <p>Room charge{order.note ? ` · Note: ${order.note}` : ""}</p>
                    </div>
                    {next ? (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void advance(order)}
                        className="h-11 min-w-[9rem] rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-60"
                      >
                        {busyId === order.id ? "Updating…" : ACTION_LABEL[order.kitchen] || "Advance"}
                      </button>
                    ) : (
                      <p className="text-sm font-medium text-emerald-700">Delivered</p>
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

function maskName(name: string) {
  return name.replace(/[A-Za-z]/g, "*");
}

function formatElapsed(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec}s ago`;
  const mins = Math.floor(totalSec / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ${mins % 60}m ago`;
}

function Gate({ title, detail, href, action }: { title: string; detail: string; href: string; action: string }) {
  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="mx-auto w-full max-w-md px-6 py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-neutral-600">{detail}</p>
        <Link
          href={href}
          className="mt-8 flex h-12 w-full items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white"
        >
          {action}
        </Link>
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
