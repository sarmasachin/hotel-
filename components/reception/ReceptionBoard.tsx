"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatRupee } from "@/lib/demo-menu";
import type { KitchenStatus } from "@/lib/cart-storage";
import { kitchenHref, loginHref, ownerHref } from "@/lib/paths";

type StaffUser = {
  email: string;
  role: string;
  slug: string;
  name: string;
};

type ReceptionOrder = {
  id: string;
  slug: string;
  tableLabel: string;
  pay: "later" | "now";
  claim: boolean;
  paid: boolean;
  kitchen: KitchenStatus;
  placedAt: number;
  lines: { id: string; name: string; qty: number; price: number }[];
  total: number;
  name: string;
  phone: string;
  note: string;
};

type Filter = "unpaid" | "claims" | "paid";

export function ReceptionBoard({ slug }: { slug: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [orders, setOrders] = useState<ReceptionOrder[]>([]);
  const [filter, setFilter] = useState<Filter>("unpaid");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [now, setNow] = useState(() => Date.now());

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
    if (sessionData.user.role === "kitchen") {
      setStaff(sessionData.user);
      setReady(true);
      return;
    }
    setStaff(sessionData.user);

    const ordersRes = await fetch(`/api/reception/orders?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    if (ordersRes.status === 401 || ordersRes.status === 403) {
      setStaff(sessionData.user);
      setOrders([]);
      setError(ordersRes.status === 403 ? "Reception access required." : "Sign in required.");
      setReady(true);
      return;
    }
    const ordersData = (await ordersRes.json()) as {
      ok?: boolean;
      orders?: ReceptionOrder[];
      error?: string;
    };
    if (!ordersRes.ok || !ordersData.ok) {
      setError(ordersData.error || "Could not load reception orders.");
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

  const visible = useMemo(() => {
    return orders.filter((order) => {
      if (filter === "paid") return order.paid;
      if (filter === "claims") return !order.paid && order.pay === "now" && order.claim;
      return !order.paid;
    });
  }, [orders, filter]);

  const counts = useMemo(
    () => ({
      unpaid: orders.filter((order) => !order.paid).length,
      claims: orders.filter((order) => !order.paid && order.pay === "now" && order.claim).length,
      paid: orders.filter((order) => order.paid).length,
    }),
    [orders],
  );

  async function runAction(order: ReceptionOrder, action: "mark_paid" | "reject_claim") {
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
        body: JSON.stringify({ slug, id: order.id, action }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        order?: ReceptionOrder;
      };
      if (!response.ok || !data.ok || !data.order) {
        setError(data.error || "Could not update payment.");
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
          <h1 className="text-2xl font-semibold tracking-tight">Reception sign-in needed</h1>
          <p className="mt-2 text-sm text-neutral-600">Staff must sign in before bills can be settled.</p>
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

  if (staff.role === "kitchen") {
    return (
      <div className="min-h-dvh bg-white text-neutral-900">
        <div className="mx-auto w-full max-w-md px-6 py-16 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Reception only</h1>
          <p className="mt-2 text-sm text-neutral-600">
            Kitchen staff use the kitchen board. Payment settle is for reception / owner.
          </p>
          <Link
            href={kitchenHref(slug)}
            className="mt-8 flex h-12 w-full items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white"
          >
            Open kitchen board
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
              <p className="text-sm text-neutral-500">Live reception</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight">Bills board</h1>
              <p className="mt-1 text-sm text-neutral-600">
                {staff.name} · {staff.role} · guest cannot mark paid
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={kitchenHref(slug)}
                className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-4 text-sm font-semibold"
              >
                Kitchen
              </Link>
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

          <div className="mt-5 grid grid-cols-3 gap-2" role="tablist" aria-label="Reception filters">
            {(
              [
                ["unpaid", "Unpaid", counts.unpaid],
                ["claims", "UPI claims", counts.claims],
                ["paid", "Paid", counts.paid],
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
            <p className="text-lg font-semibold">No bills here</p>
            <p className="mt-2 text-sm text-neutral-600">
              New guest orders show under Unpaid. UPI “I have paid” claims show in UPI claims.
            </p>
          </div>
        ) : (
          <ul className="mt-6 space-y-4">
            {visible.map((order) => {
              const age = formatElapsed(now - order.placedAt);
              return (
                <li
                  key={order.id}
                  className="rounded-3xl border border-neutral-200 bg-white px-5 py-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xl font-semibold tracking-tight">{order.id}</p>
                      <p className="mt-1 text-sm text-neutral-600">
                        {order.tableLabel} · {order.name} · {order.phone} · {age}
                      </p>
                    </div>
                    <span className="inline-flex rounded-full border border-neutral-300 px-3 py-1 text-xs font-semibold">
                      {order.paid
                        ? "Paid"
                        : order.pay === "later"
                          ? "Pay later"
                          : order.claim
                            ? "UPI claimed"
                            : "Pay now"}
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
                        Kitchen: {order.kitchen}
                        {order.note ? ` · Note: ${order.note}` : ""}
                      </p>
                    </div>
                    {order.paid ? (
                      <p className="text-sm font-medium text-emerald-700">Settled</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {order.pay === "now" && order.claim ? (
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => void runAction(order, "reject_claim")}
                            className="h-11 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
                          >
                            Reject claim
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => void runAction(order, "mark_paid")}
                          className="h-11 min-w-[9rem] rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-60"
                        >
                          {busyId === order.id
                            ? "Updating…"
                            : order.pay === "now" && order.claim
                              ? "Confirm UPI"
                              : "Mark paid"}
                        </button>
                      </div>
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
