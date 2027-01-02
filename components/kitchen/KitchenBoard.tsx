"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { loginHref } from "@/lib/paths";
import { staffCanOpenBoardSlug, staffHomeForUser } from "@/lib/staff-route-access";
import { playOrderChime, unlockOrderChime } from "@/lib/order-chime";
import { startClientPoll } from "@/lib/client-poll";
import { KitchenHeader, KitchenStats, kitchenLoginGate } from "@/components/kitchen/KitchenChrome";
import { KitchenTicketCard, type KitchenOrder } from "@/components/kitchen/KitchenTicketCard";
import { NEXT_STATUS, readBrowserCookie } from "@/components/kitchen/kitchen-ui";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type StaffUser = {
  email: string;
  role: string;
  slug: string;
  name: string;
  venue?: string;
};

type Filter = "active" | "ready" | "served";

export function KitchenBoard({ slug, restaurantName }: { slug: string; restaurantName: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [filter, setFilter] = useState<Filter>("active");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [pulse, setPulse] = useState(true);
  const [soundOn, setSoundOn] = useState(false);
  const seenRef = useState(() => new Set<string>())[0];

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
    if (!sessionData.user) {
      setStaff(null);
      setReady(true);
      return;
    }
    if (!staffCanOpenBoardSlug("kitchen", sessionData.user, slug)) {
      router.replace(staffHomeForUser(sessionData.user));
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
    const nextOrders = ordersData.orders || [];
    const fresh = nextOrders.filter((order) => !order.cancelled && order.kitchen === "received" && !seenRef.has(order.id));
    if (seenRef.size > 0 && fresh.length > 0) playOrderChime();
    for (const order of nextOrders) seenRef.add(order.id);
    setOrders(nextOrders);
    setError("");
    setReady(true);
  }, [router, seenRef, slug]);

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
      if (order.cancelled) return false;
      if (filter === "active") return order.kitchen === "received" || order.kitchen === "preparing";
      if (filter === "ready") return order.kitchen === "ready";
      return order.kitchen === "served";
    });
  }, [orders, filter]);

  const counts = useMemo(
    () => ({
      fresh: orders.filter((order) => !order.cancelled && order.kitchen === "received").length,
      preparing: orders.filter((order) => !order.cancelled && order.kitchen === "preparing").length,
      active: orders.filter((order) => !order.cancelled && (order.kitchen === "received" || order.kitchen === "preparing"))
        .length,
      ready: orders.filter((order) => !order.cancelled && order.kitchen === "ready").length,
      served: orders.filter((order) => !order.cancelled && order.kitchen === "served").length,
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
      const data = await safeReadJson<{ order?: KitchenOrder }>(response);
      if (!response.ok || !data?.ok || !data.order) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't update order."));
      } else {
        setOrders((current) => current.map((entry) => (entry.id === data.order!.id ? { ...entry, ...data.order! } : entry)));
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

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f4f6fb] text-sm font-semibold text-[#8b93a7]">
        Opening kitchen desk…
      </div>
    );
  }
  if (!staff) return kitchenLoginGate();
  if (!staffCanOpenBoardSlug("kitchen", staff, slug)) return <div className="min-h-dvh bg-[#f4f6fb]" />;

  return (
    <div className="min-h-dvh bg-[#f4f6fb] text-[#1f2430]">
      <KitchenHeader
        restaurantName={restaurantName}
        staffName={staff.name}
        role={staff.role}
        slug={slug}
        soundOn={soundOn}
        onSound={() => {
          unlockOrderChime();
          setSoundOn(true);
        }}
        onLogout={() => void logout()}
      />
      <div className="mx-auto w-full max-w-6xl space-y-4 px-3 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:px-6 md:py-5">
        <KitchenStats fresh={counts.fresh} preparing={counts.preparing} ready={counts.ready} served={counts.served} />

        <div className="rounded-[22px] border border-[#eceef5] bg-white p-3 shadow-[0_10px_30px_rgba(31,36,48,0.04)] md:p-4">
          <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Kitchen filters">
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
                  className={`min-h-12 rounded-2xl px-2 py-2 text-sm font-semibold ${
                    selected ? "bg-[#7c5cfc] text-white" : "border border-[#eceef5] bg-[#f8f9fc] text-[#1f2430]"
                  }`}
                >
                  {label}
                  <span className={`mt-0.5 block text-xs ${selected ? "text-white/80" : "text-[#8b93a7]"}`}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {error ? <p className="rounded-2xl border border-[#f6d5d7] bg-[#fdecee] px-4 py-3 text-sm text-[#d1434b]">{error}</p> : null}

        {visible.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-[#d9deea] bg-white px-5 py-14 text-center">
            <p className="text-lg font-semibold">No orders here</p>
            <p className="mt-2 text-sm text-[#8b93a7]">New table and waiter orders show under Active.</p>
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {visible.map((order) => (
              <KitchenTicketCard
                key={order.id}
                order={order}
                restaurantName={restaurantName}
                now={now}
                pulse={pulse}
                busy={busyId === order.id}
                onAdvance={() => void advance(order)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
