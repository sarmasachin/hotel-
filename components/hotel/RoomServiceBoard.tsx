"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatHotelRupee } from "@/lib/demo-hotel";
import type { KitchenStatus } from "@/lib/cart-storage";
import { kitchenTimeline } from "@/lib/cart-storage";
import { frontDeskHref, hotelOwnerHref, loginHref } from "@/lib/paths";
import { startClientPoll } from "@/lib/client-poll";
import { staffSessionCanOpenHotel } from "@/lib/hotel-staff-client";
import { useHotelNotify } from "@/lib/hotel-notify";
import { HotelSoundButton } from "@/components/hotel/HotelSoundButton";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type StaffUser = {
  email: string;
  role: string;
  slug: string;
  name: string;
  venue?: string;
  hotelSlugs?: string[];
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
  useHotelNotify(
    orders.filter((order) => order.kitchen === "received").map((order) => `order:${order.id}`),
    ready && Boolean(staff),
  );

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
    if (!sessionData.user || !staffSessionCanOpenHotel(sessionData.user, slug)) {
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

  useEffect(() => startClientPoll(() => {
    setNow(Date.now());
    return load();
  }, 4000), [load]);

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
      const data = await safeReadJson<{ order?: ServiceOrder }>(response);
      if (!response.ok || !data?.ok || !data.order) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't update order."));
      } else {
        setOrders((current) =>
          current.map((entry) => (entry.id === data.order!.id ? data.order! : entry)),
        );
        setError("");
      }
    } catch (err) {
      setError(friendlyFetchError(err));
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

  if (!ready) return <div className="hotel-front-desk min-h-dvh" />;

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
    <div className="hotel-front-desk fd-service">
      <div className="fd-service-shell">
        <header className="fd-service-head">
          <div className="fd-service-title">
            <p className="fd-eyebrow">Live room service</p>
            <h1>Order board</h1>
            <p className="fd-lead">
              {staff.name} · charged to room · refreshes every few seconds
            </p>
          </div>
          <div className="fd-row fd-service-actions">
            {(staff.role === "reception" || staff.role === "owner") && (
              <Link href={frontDeskHref(slug)} className="fd-btn-ghost">Front desk</Link>
            )}
            {staff.role === "owner" ? (
              <Link href={hotelOwnerHref(slug)} className="fd-btn-ghost">Hotel admin</Link>
            ) : null}
            <HotelSoundButton className="fd-btn-ghost" />
            <button type="button" onClick={() => void logout()} className="fd-btn-ghost">
              Sign out
            </button>
          </div>
          <div className="fd-service-filters" role="tablist" aria-label="Room service filters">
            {(
              [
                ["active", "Active", counts.active],
                ["ready", "Ready", counts.ready],
                ["served", "Served", counts.served],
              ] as const
            ).map(([id, label, count]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={filter === id}
                onClick={() => setFilter(id)}
                className={filter === id ? "is-on" : ""}
              >
                {label}
                <span>{count}</span>
              </button>
            ))}
          </div>
        </header>

        {error ? <p className="fd-notice fd-notice-error mt-4">{error}</p> : null}

        {visible.length === 0 ? (
          <div className="fd-empty mt-4">
            <p>No orders here</p>
            <span>When a guest places room service from the door QR, it shows up on this board.</span>
          </div>
        ) : (
          <ul className="fd-service-list">
            {visible.map((order) => {
              const next = NEXT_STATUS[order.kitchen];
              const age = formatElapsed(now - order.placedAt);
              const step = kitchenTimeline.find((entry) => entry.id === order.kitchen);
              const isNew = order.kitchen === "received";
              return (
                <li key={order.id} className="fd-service-card">
                  <div className="fd-room-top">
                    <div>
                      <div className="fd-row">
                        <p className="text-xl font-semibold tracking-tight">{order.id}</p>
                        {isNew ? (
                          <span className="fd-pill fd-pill-cleaning">
                            <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#b86a12] ${pulse ? "opacity-100" : "opacity-40"}`} />
                            New
                          </span>
                        ) : null}
                      </div>
                      <p className="fd-copy">
                        {order.tableLabel} · {maskName(order.name)} · {age}
                      </p>
                    </div>
                    <span className="fd-pill fd-pill-ended">{step?.title || order.kitchen}</span>
                  </div>
                  <ul className="mt-4 space-y-2 text-sm">
                    {order.lines.map((line) => (
                      <li key={line.id} className="flex justify-between gap-3">
                        <span>{line.qty} × {line.name}</span>
                        <span className="text-[#5d6578]">{formatHotelRupee(line.price * line.qty)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="fd-actions">
                    <div className="text-sm text-[#5d6578]">
                      <p className="font-semibold text-[#1f2430]">{formatHotelRupee(order.total)}</p>
                      <p>Room charge{order.note ? ` · Note: ${order.note}` : ""}</p>
                    </div>
                    {next ? (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void advance(order)}
                        className="fd-btn"
                      >
                        {busyId === order.id ? "Updating…" : ACTION_LABEL[order.kitchen] || "Advance"}
                      </button>
                    ) : (
                      <p className="text-sm font-medium text-[#1f7a46]">Delivered</p>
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
    <div className="hotel-front-desk fd-gate">
      <div className="fd-gate-card">
        <h1>{title}</h1>
        <p>{detail}</p>
        <Link href={href}>{action}</Link>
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
