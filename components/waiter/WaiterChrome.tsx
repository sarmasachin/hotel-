"use client";

import Link from "next/link";
import { loginHref, ownerHref } from "@/lib/paths";

export type WaiterFloorTable = {
  table: string;
  label: string;
  busy: boolean;
  unpaid: number;
  openOrders: number;
};

export function WaiterGate({
  title,
  detail,
  actionHref,
  action,
}: {
  title: string;
  detail: string;
  actionHref?: string;
  action?: string;
}) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f4f6fb] px-5 text-[#1f2430]">
      <div className="w-full max-w-md rounded-[28px] border border-[#eceef5] bg-white px-7 py-10 text-center shadow-[0_18px_50px_rgba(31,36,48,0.08)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7c5cfc] text-sm font-bold text-white">W</div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-[#8b93a7]">{detail}</p>
        {actionHref && action ? (
          <Link href={actionHref} className="mt-8 flex h-12 items-center justify-center rounded-full bg-[#7c5cfc] text-sm font-semibold text-white">
            {action}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

export function WaiterHeader({
  restaurantName,
  staffName,
  role,
  slug,
  accepting,
  tableLabel,
  onBack,
  onLogout,
}: {
  restaurantName: string;
  staffName: string;
  role: string;
  slug: string;
  accepting: boolean;
  tableLabel?: string;
  onBack?: () => void;
  onLogout: () => void;
}) {
  const initial = (restaurantName || "R").slice(0, 1).toUpperCase();
  const ordering = Boolean(onBack && tableLabel);
  return (
    <header className="sticky top-0 z-30 border-b border-[#eceef5] bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-3 py-2 md:px-6 md:py-3">
        {ordering ? (
          <div className="flex min-w-0 items-center gap-2 lg:hidden">
            <button type="button" onClick={onBack} className="inline-flex h-11 shrink-0 items-center rounded-full border border-[#eceef5] px-3 text-sm font-semibold text-[#1f2430]">
              Tables
            </button>
            <h1 className="truncate text-lg font-semibold text-[#1f2430]">{tableLabel}</h1>
          </div>
        ) : null}
        <div className={`min-w-0 items-center gap-3 ${ordering ? "hidden lg:flex" : "flex"}`}>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#7c5cfc] text-sm font-bold text-white">{initial}</div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8b93a7]">
              {accepting ? "Taking orders" : "Orders paused"}
              <span className="hidden sm:inline"> · {staffName}</span>
            </p>
            <h1 className="truncate text-lg font-semibold tracking-tight text-[#1f2430]">{restaurantName}</h1>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`hidden rounded-full px-3 py-1.5 text-xs font-semibold sm:inline-flex ${accepting ? "bg-[#e9fbf3] text-[#1f9d63]" : "bg-[#fdecee] text-[#d1434b]"}`}>
            {accepting ? "Taking orders" : "Orders paused"}
          </span>
          {role === "owner" ? (
            <Link href={ownerHref(slug)} className={`h-11 items-center rounded-full border border-[#eceef5] px-3 text-sm font-semibold text-[#1f2430] ${ordering ? "hidden lg:inline-flex" : "inline-flex"}`}>
              Owner
            </Link>
          ) : null}
          <button type="button" onClick={onLogout} className="inline-flex h-11 items-center rounded-full bg-[#1f2430] px-3 text-sm font-semibold text-white">
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}

export function WaiterFloor({
  tables,
  onPick,
}: {
  tables: WaiterFloorTable[];
  onPick: (table: string) => void;
}) {
  const free = tables.filter((row) => !row.busy);
  return (
    <section className="pb-[env(safe-area-inset-bottom)]">
      <div className="rounded-[16px] border border-[#eceef5] bg-white px-3 py-3 shadow-[0_10px_30px_rgba(31,36,48,0.04)]">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8b93a7]">Free tables</p>
        <p className="mt-1 text-lg font-semibold tracking-tight text-[#1f2430]">{free.length}</p>
      </div>
      <p className="mt-4 text-sm font-semibold text-[#1f2430]">Tap a free table to take the order</p>
      {free.length === 0 ? <p className="mt-3 rounded-[20px] border border-[#eceef5] bg-white px-4 py-6 text-sm text-[#8b93a7]">No free table right now.</p> : null}
      <div className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-4">
        {free.map((row) => (
          <button
            key={row.table}
            type="button"
            onClick={() => onPick(row.table)}
            className="min-h-[108px] rounded-[20px] border border-[#eceef5] bg-white p-3 text-left shadow-[0_10px_30px_rgba(31,36,48,0.04)] active:scale-[0.99]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#f4f1ff] text-sm font-bold text-[#7c5cfc]">
                {row.table}
              </div>
              <span className="rounded-full bg-[#e9fbf3] px-2 py-1 text-[10px] font-semibold text-[#1f9d63]">Free</span>
            </div>
            <p className="mt-3 truncate text-base font-semibold text-[#1f2430]">{row.label}</p>
            <p className="mt-1 truncate text-xs text-[#8b93a7]">Ready for a new order</p>
          </button>
        ))}
      </div>
    </section>
  );
}

export function waiterLoginGate() {
  return (
    <WaiterGate
      title="Waiter sign-in needed"
      detail="Sign in with a waiter or owner account to take table orders."
      actionHref={loginHref()}
      action="Go to staff login"
    />
  );
}
