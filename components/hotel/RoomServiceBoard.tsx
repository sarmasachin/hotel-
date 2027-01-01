"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { frontDeskHref, hotelOwnerHref, loginHref } from "@/lib/paths";
import { startClientPoll } from "@/lib/client-poll";
import { staffSessionCanOpenHotel } from "@/lib/hotel-staff-client";
import { useHotelNotify } from "@/lib/hotel-notify";
import { HotelSoundButton } from "@/components/hotel/HotelSoundButton";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import {
  formatElapsed,
  orderSourceOf,
  RoomServiceOrderCard,
  type OrderSource,
  type ServiceOrder,
} from "@/components/hotel/RoomServiceOrderCard";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type StaffUser = {
  email: string;
  role: string;
  slug: string;
  name: string;
  venue?: string;
  hotelSlugs?: string[];
};

type TableRequest = {
  id: string;
  table: string;
  tableLabel: string;
  kind: "waiter" | "bill";
  createdAt: number;
};

type Filter = "active" | "ready" | "served";
type SourceFilter = "all" | OrderSource;

export function RoomServiceBoard({ slug }: { slug: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [requests, setRequests] = useState<TableRequest[]>([]);
  const [hotelName, setHotelName] = useState("Hotel");
  const [gstin, setGstin] = useState("");
  const [canSendBill, setCanSendBill] = useState(false);
  const [filter, setFilter] = useState<Filter>("active");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [pulse, setPulse] = useState(true);
  useHotelNotify(
    [
      ...orders.filter((order) => order.kitchen === "received").map((order) => `order:${order.id}`),
      ...requests.map((req) => `table-req:${req.id}`),
    ],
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
      setError(ordersRes.status === 403 ? "Kitchen access required." : "Sign in required.");
      setReady(true);
      return;
    }
    const ordersData = (await ordersRes.json()) as {
      ok?: boolean;
      orders?: ServiceOrder[];
      serviceRequests?: TableRequest[];
      hotelName?: string;
      gstin?: string;
      canSendBill?: boolean;
      error?: string;
    };
    if (!ordersRes.ok || !ordersData.ok) {
      setError(ordersData.error || "Could not load orders.");
      setReady(true);
      return;
    }
    setOrders(ordersData.orders || []);
    setRequests(ordersData.serviceRequests || []);
    if (ordersData.hotelName) setHotelName(ordersData.hotelName);
    setGstin(ordersData.gstin || "");
    setCanSendBill(Boolean(ordersData.canSendBill));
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

  const bySource = useMemo(() => {
    if (sourceFilter === "all") return orders;
    return orders.filter((order) => orderSourceOf(order) === sourceFilter);
  }, [orders, sourceFilter]);

  const visible = useMemo(() => {
    return bySource.filter((order) => {
      if (filter === "active") return order.kitchen === "received" || order.kitchen === "preparing";
      if (filter === "ready") return order.kitchen === "ready";
      return order.kitchen === "served";
    });
  }, [bySource, filter]);
  const pager = usePagination(visible, 8, `${slug}:${filter}:${sourceFilter}`);

  const counts = useMemo(
    () => ({
      active: bySource.filter((o) => o.kitchen === "received" || o.kitchen === "preparing").length,
      ready: bySource.filter((o) => o.kitchen === "ready").length,
      served: bySource.filter((o) => o.kitchen === "served").length,
    }),
    [bySource],
  );

  async function patchOrder(body: Record<string, unknown>, busyKey: string, fallbackError: string) {
    if (busyId) return;
    setBusyId(busyKey);
    try {
      const response = await fetch("/api/room-service/orders", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, ...body }),
      });
      const data = await safeReadJson<{ order?: ServiceOrder; request?: TableRequest }>(response);
      if (!response.ok || !data?.ok) {
        setError(friendlyAppError(data?.error, undefined, fallbackError));
        return;
      }
      if (data.order) {
        setOrders((current) =>
          current.map((entry) => (entry.id === data.order!.id ? data.order! : entry)),
        );
      }
      if (data.request) {
        setRequests((current) => current.filter((req) => req.id !== data.request!.id));
      }
      setError("");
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
        title="Kitchen sign-in needed"
        detail="Sign in with the hotel kitchen / room service account to open the live board."
        href={loginHref()}
        action="Go to staff login"
      />
    );
  }

  if (staff.venue !== "hotel") {
    return (
      <Gate
        title="Hotel kitchen board only"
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
            <p className="fd-eyebrow">Live kitchen</p>
            <h1>Room &amp; dining orders</h1>
            <p className="fd-lead">
              {staff.name} · room service, restaurant tables, takeaway &amp; delivery · refreshes automatically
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
          <div className="fd-row mt-3 flex-wrap gap-2" role="group" aria-label="Order source">
            {(
              [
                ["all", "All"],
                ["room", "Room"],
                ["dinein", "Dine-in"],
                ["takeaway", "Takeaway"],
                ["delivery", "Delivery"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSourceFilter(id)}
                className={sourceFilter === id ? "fd-btn" : "fd-btn-ghost"}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="fd-service-filters" role="tablist" aria-label="Kitchen status filters">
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

        {requests.length > 0 ? (
          <section className="fd-service-card mt-4">
            <p className="text-sm font-semibold">Open table requests ({requests.length})</p>
            <ul className="mt-2 space-y-2">
              {requests.map((req) => (
                <li key={req.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>
                    {req.tableLabel} · {req.kind === "bill" ? "Requested bill" : "Called waiter"} · {formatElapsed(now - req.createdAt)}
                  </span>
                  <button
                    type="button"
                    disabled={busyId === `req-${req.id}`}
                    onClick={() => void patchOrder({ action: "close_request", requestId: req.id }, `req-${req.id}`, "Couldn't close request.")}
                    className="fd-btn-ghost"
                  >
                    {busyId === `req-${req.id}` ? "Closing…" : "Mark done"}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {error ? <p className="fd-notice fd-notice-error mt-4">{error}</p> : null}

        {visible.length === 0 ? (
          <div className="fd-empty mt-4">
            <p>No orders here</p>
            <span>Orders from room QR codes, restaurant tables, takeaway, and delivery appear here live.</span>
          </div>
        ) : (
          <ul className="fd-service-list">
            {pager.paged.map((order) => (
              <RoomServiceOrderCard
                key={order.id}
                slug={slug}
                hotelName={hotelName}
                gstin={gstin}
                canSendBill={canSendBill}
                order={order}
                now={now}
                pulse={pulse}
                busy={busyId === order.id}
                onPatch={(body, busyKey, fallbackError) => void patchOrder(body, busyKey, fallbackError)}
              />
            ))}
          </ul>
        )}
        {visible.length > 0 ? (
          <HoPagination
            page={pager.page}
            pageSize={pager.pageSize}
            total={pager.total}
            totalPages={pager.totalPages}
            pageSizeOptions={[8, 16, 24]}
            onPage={pager.setPage}
            onPageSize={pager.setPageSize}
            itemLabel="orders"
            tone="desk"
          />
        ) : null}
      </div>
    </div>
  );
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
