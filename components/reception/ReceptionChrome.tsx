"use client";

import Link from "next/link";
import { formatRupee } from "@/lib/format-rupee";
import { kitchenHref, loginHref, ownerHref } from "@/lib/paths";

export function ReceptionGate({
  title,
  detail,
  actionHref,
  action,
}: {
  title: string;
  detail: string;
  actionHref: string;
  action: string;
}) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f4f6fb] px-5 text-[#1f2430]">
      <div className="w-full max-w-md rounded-[28px] border border-[#eceef5] bg-white px-7 py-10 text-center shadow-[0_18px_50px_rgba(31,36,48,0.08)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7c5cfc] text-sm font-bold text-white">R</div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-[#8b93a7]">{detail}</p>
        <Link href={actionHref} className="mt-8 flex h-12 items-center justify-center rounded-full bg-[#7c5cfc] text-sm font-semibold text-white">
          {action}
        </Link>
      </div>
    </div>
  );
}

export function ReceptionHeader({
  restaurantName,
  staffName,
  role,
  slug,
  onLogout,
}: {
  restaurantName: string;
  staffName: string;
  role: string;
  slug: string;
  onLogout: () => void;
}) {
  const initial = (restaurantName || "R").slice(0, 1).toUpperCase();
  return (
    <header className="sticky top-0 z-30 border-b border-[#eceef5] bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-3 py-2.5 md:px-6 md:py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#7c5cfc] text-sm font-bold text-white">{initial}</div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8b93a7]">Reception desk · {staffName}</p>
            <h1 className="truncate text-lg font-semibold tracking-tight text-[#1f2430]">{restaurantName}</h1>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link href={kitchenHref(slug)} className="hidden h-11 items-center rounded-full border border-[#eceef5] px-3 text-sm font-semibold text-[#1f2430] sm:inline-flex">
            Kitchen
          </Link>
          {role === "owner" ? (
            <Link href={ownerHref(slug)} className="hidden h-11 items-center rounded-full border border-[#eceef5] px-3 text-sm font-semibold text-[#1f2430] sm:inline-flex">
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

export function ReceptionStats({
  unpaidCount,
  unpaidTotal,
  claims,
  paid,
}: {
  unpaidCount: number;
  unpaidTotal: number;
  claims: number;
  paid: number;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      <StatCard label="To collect" value={formatRupee(unpaidTotal)} hint={`${unpaidCount} unpaid bills`} />
      <StatCard label="Unpaid" value={String(unpaidCount)} hint="Open bills" />
      <StatCard label="UPI claims" value={String(claims)} hint="Need confirm" />
      <StatCard label="Paid" value={String(paid)} hint="Settled bills" />
    </div>
  );
}

function StatCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-[18px] border border-[#eceef5] bg-white px-3 py-3 shadow-[0_10px_30px_rgba(31,36,48,0.04)] md:rounded-[22px] md:px-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8b93a7]">{label}</p>
      <p className="mt-1 truncate text-xl font-semibold tracking-tight text-[#1f2430]">{value}</p>
      <p className="mt-0.5 truncate text-xs text-[#8b93a7]">{hint}</p>
    </div>
  );
}

export function receptionLoginGate() {
  return (
    <ReceptionGate
      title="Reception sign-in needed"
      detail="Sign in with a reception or owner account to settle bills."
      actionHref={loginHref()}
      action="Go to staff login"
    />
  );
}

export function receptionKitchenGate(slug: string) {
  return (
    <ReceptionGate
      title="Reception only"
      detail="Kitchen staff use the kitchen board. Payment settle is for reception and owner."
      actionHref={kitchenHref(slug)}
      action="Open kitchen board"
    />
  );
}
