"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { loginHref } from "@/lib/paths";
import { staffCanOpenBoardSlug, staffHomeForUser } from "@/lib/staff-route-access";
import { ReceptionBillCard, type ReceptionBill } from "@/components/reception/ReceptionBillCard";
import { ReceptionSplitBill, type SplitView } from "@/components/reception/ReceptionSplitBill";
import { ReceptionHeader, ReceptionStats, receptionLoginGate } from "@/components/reception/ReceptionChrome";
import { ReceptionRequests } from "@/components/reception/ReceptionRequests";
import { StaffTableMerge } from "@/components/reception/StaffTableMerge";
import { readBrowserCookie, type PaidMethod } from "@/components/reception/reception-ui";
import { startClientPoll } from "@/lib/client-poll";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type StaffUser = {
  email: string;
  role: string;
  slug: string;
  name: string;
  venue?: string;
};

type Filter = "unpaid" | "claims" | "paid";

export function ReceptionBoard({ slug, restaurantName, gstin }: { slug: string; restaurantName: string; gstin: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [orders, setOrders] = useState<ReceptionBill[]>([]);
  const [splits, setSplits] = useState<SplitView[]>([]);
  const [tables, setTables] = useState<{ id: string; label: string }[]>([]);
  const [merges, setMerges] = useState<{ id: string; tables: string[]; label: string }[]>([]);
  const [filter, setFilter] = useState<Filter>("unpaid");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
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
    if (!staffCanOpenBoardSlug("reception", sessionData.user, slug)) {
      router.replace(staffHomeForUser(sessionData.user));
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
      orders?: ReceptionBill[];
      splits?: SplitView[];
      tables?: { id: string; label: string }[];
      merges?: { id: string; tables: string[]; label: string }[];
      error?: string;
    };
    if (!ordersRes.ok || !ordersData.ok) {
      setError(ordersData.error || "Could not load reception orders.");
      setReady(true);
      return;
    }
    setOrders(ordersData.orders || []);
    setSplits(ordersData.splits || []);
    setTables(ordersData.tables || []);
    setMerges(ordersData.merges || []);
    setError("");
    setReady(true);
    } catch (err) {
      setError(friendlyFetchError(err));
      setReady(true);
    }
  }, [router, slug]);

  useEffect(() => startClientPoll(() => {
    setNow(Date.now());
    return load();
  }, 4000), [load]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (order.cancelled) return false;
      if (filter === "paid" && !order.paid) return false;
      if (filter === "claims" && !(!order.paid && order.pay === "now" && order.claim)) return false;
      if (filter === "unpaid" && order.paid) return false;
      if (!needle) return true;
      return `${order.id} ${order.tableLabel} ${order.name} ${order.phone} ${order.address || ""}`.toLowerCase().includes(needle);
    });
  }, [orders, filter, query]);

  const counts = useMemo(() => {
    const open = orders.filter((order) => !order.cancelled && !order.paid);
    return {
      unpaid: open.length,
      unpaidTotal:
        open.reduce((sum, order) => sum + order.total, 0) -
        splits.filter((split) => !split.closedAt).reduce((sum, split) => sum + split.shares.filter((share) => share.paid).reduce((paid, share) => paid + share.amount, 0), 0),
      claims: orders.filter((order) => !order.cancelled && !order.paid && order.pay === "now" && order.claim).length,
      paid: orders.filter((order) => order.paid).length,
    };
  }, [orders, splits]);

  async function runAction(order: ReceptionBill, action: "mark_paid" | "reject_claim", method?: PaidMethod) {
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
        body: JSON.stringify({ slug, id: order.id, action, method }),
      });
      const data = await safeReadJson<{ order?: ReceptionBill; }>(response);
      if (!response.ok || !data?.ok || !data.order) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't update payment."));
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
        Opening reception desk…
      </div>
    );
  }
  if (!staff) return receptionLoginGate();
  if (!staffCanOpenBoardSlug("reception", staff, slug)) return <div className="min-h-dvh bg-[#f4f6fb]" />;

  return (
    <div className="min-h-dvh bg-[#f4f6fb] text-[#1f2430]">
      <ReceptionHeader
        restaurantName={restaurantName}
        staffName={staff.name}
        role={staff.role}
        slug={slug}
        onLogout={() => void logout()}
      />
      <div className="mx-auto w-full max-w-6xl space-y-4 px-3 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:px-6 md:py-5">
        {staff.role !== "reception" && staff.role !== "owner" ? (
          <p className="rounded-2xl border border-[#f6d5d7] bg-[#fdecee] px-4 py-3 text-sm text-[#d1434b]">Reception access required.</p>
        ) : null}
        <ReceptionStats unpaidCount={counts.unpaid} unpaidTotal={counts.unpaidTotal} claims={counts.claims} paid={counts.paid} />
        <ReceptionRequests slug={slug} />
        <ReceptionSplitBill slug={slug} restaurantName={restaurantName} gstin={gstin} orders={orders} splits={splits} merges={merges} filter={filter} query={query} onChanged={() => void load()} />
        <StaffTableMerge slug={slug} tables={tables} merges={merges} onChanged={() => void load()} />

        <div className="rounded-[22px] border border-[#eceef5] bg-white p-3 shadow-[0_10px_30px_rgba(31,36,48,0.04)] md:p-4">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search order, table, guest, or mobile"
            className="h-12 w-full rounded-2xl border border-[#eceef5] bg-[#f8f9fc] px-3 text-base outline-none focus:border-[#7c5cfc]"
          />
          <div className="mt-3 grid grid-cols-3 gap-2" role="tablist" aria-label="Reception filters">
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
            <p className="text-lg font-semibold">No bills here</p>
            <p className="mt-2 text-sm text-[#8b93a7]">New orders show under Unpaid. UPI claims wait in UPI claims.</p>
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {visible.map((order) => (
              <ReceptionBillCard
                key={order.id}
                slug={slug}
                order={order}
                now={now}
                busy={busyId === order.id}
                splitLocked={splits.some((split) => !split.closedAt && split.orderIds.includes(order.id))}
                settleNote={splitSettleNote(splits, order.id)}
                onPaid={(method) => void runAction(order, "mark_paid", method)}
                onReject={() => void runAction(order, "reject_claim")}
                onMoved={() => void load()}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function splitSettleNote(splits: SplitView[], orderId: string) {
  const split = splits.find((entry) => entry.closedAt && entry.orderIds.includes(orderId));
  if (!split) return "";
  return split.shares
    .map((share) => `${share.label} ${share.paidMethod ? share.paidMethod.toUpperCase() : "paid"}`)
    .join(" · ");
}
