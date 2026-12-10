"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatRupee, type MenuItem } from "@/lib/demo-menu";
import { hotelOwnerHref, kitchenHref, loginHref, receptionHref } from "@/lib/paths";
import { OwnerMenuEditor } from "@/components/owner/OwnerMenuEditor";
import { OwnerQr } from "@/components/owner/OwnerQr";
import { OwnerSettingsForm, type OwnerSettings } from "@/components/owner/OwnerSettingsForm";

type StaffUser = {
  email: string;
  role: string;
  slug: string;
  name: string;
  venue?: string;
};

type ReportBlock = {
  orders: number;
  paidOrders: number;
  unpaidOrders: number;
  salesTotal: number;
  unpaidTotal: number;
  topItems: { name: string; qty: number }[];
};

type OwnerReport = {
  today: ReportBlock;
  week: ReportBlock;
  all: ReportBlock;
  tables: { table: string; label: string; menuUrl: string }[];
};

type Tab = "reports" | "menu" | "qr" | "settings";

export function OwnerDashboard({ slug }: { slug: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [restaurantName, setRestaurantName] = useState("");
  const [settings, setSettings] = useState<OwnerSettings | null>(null);
  const [report, setReport] = useState<OwnerReport | null>(null);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("reports");
  const [origin, setOrigin] = useState("");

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
    if (sessionData.user.venue === "hotel" && sessionData.user.role === "owner") {
      router.replace(hotelOwnerHref(sessionData.user.slug || slug));
      return;
    }
    if (sessionData.user.role !== "owner" || sessionData.user.venue === "hotel") {
      setReady(true);
      return;
    }

    const [summaryRes, menuRes] = await Promise.all([
      fetch(`/api/owner/summary?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      }),
      fetch(`/api/owner/menu?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      }),
    ]);

    if (summaryRes.status === 401 || summaryRes.status === 403 || menuRes.status === 401 || menuRes.status === 403) {
      setError("Owner access required.");
      setReady(true);
      return;
    }

    const summaryData = (await summaryRes.json()) as {
      ok?: boolean;
      error?: string;
      restaurant?: { name: string; upiId?: string; open?: boolean };
      report?: OwnerReport;
    };
    const menuData = (await menuRes.json()) as {
      ok?: boolean;
      error?: string;
      items?: MenuItem[];
    };

    if (!summaryRes.ok || !summaryData.ok || !summaryData.report) {
      setError(summaryData.error || "Could not load owner summary.");
      setReady(true);
      return;
    }
    if (!menuRes.ok || !menuData.ok) {
      setError(menuData.error || "Could not load menu.");
      setReady(true);
      return;
    }

    const name = summaryData.restaurant?.name || "";
    setRestaurantName(name);
    setSettings({
      name,
      upiId: summaryData.restaurant?.upiId || "",
      open: summaryData.restaurant?.open !== false,
    });
    setReport(summaryData.report);
    setItems(menuData.items || []);
    setError("");
    setReady(true);
  }, [router, slug]);

  useEffect(() => {
    setOrigin(window.location.origin);
    void load();
    const tick = window.setInterval(() => void load(), 8000);
    return () => window.clearInterval(tick);
  }, [load]);

  const soldOutCount = useMemo(() => items.filter((item) => item.soldOut).length, [items]);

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
        title="Owner sign-in needed"
        detail="Only the restaurant owner can open this dashboard."
        href={loginHref()}
        action="Go to staff login"
      />
    );
  }

  if (staff.role !== "owner") {
    return (
      <Gate
        title="Owner only"
        detail="Kitchen and reception boards stay on their own pages."
        href={staff.role === "kitchen" ? kitchenHref(slug) : receptionHref(slug)}
        action={staff.role === "kitchen" ? "Open kitchen board" : "Open reception board"}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-neutral-50 text-neutral-900">
      <div className="mx-auto w-full max-w-3xl px-4 pb-12 pt-5">
        <header className="rounded-3xl border border-neutral-200 bg-white px-5 py-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-neutral-500">Owner dashboard</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight">{restaurantName || "Restaurant"}</h1>
              <p className="mt-1 text-sm text-neutral-600">
                {staff.name} · {settings?.open === false ? "Closed" : "Open"} · {soldOutCount} sold out
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={kitchenHref(slug)}
                className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-4 text-sm font-semibold"
              >
                Kitchen
              </Link>
              <Link
                href={receptionHref(slug)}
                className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-4 text-sm font-semibold"
              >
                Reception
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold"
              >
                Sign out
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4" role="tablist" aria-label="Owner sections">
            {(
              [
                ["reports", "Reports"],
                ["menu", "Menu"],
                ["qr", "Table QR"],
                ["settings", "Settings"],
              ] as const
            ).map(([id, label]) => {
              const selected = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setTab(id)}
                  className={`rounded-2xl px-3 py-3 text-sm font-semibold ${
                    selected ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white"
                  }`}
                >
                  {label}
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

        {tab === "reports" && report ? <ReportsPanel report={report} /> : null}
        {tab === "menu" ? (
          <div className="mt-6">
            <OwnerMenuEditor
              slug={slug}
              items={items}
              onUpdated={(item) =>
                setItems((current) => current.map((entry) => (entry.id === item.id ? item : entry)))
              }
            />
          </div>
        ) : null}
        {tab === "qr" && report ? <QrPanel tables={report.tables} origin={origin} /> : null}
        {tab === "settings" && settings ? (
          <div className="mt-6">
            <OwnerSettingsForm
              slug={slug}
              settings={settings}
              onSaved={(next) => {
                setSettings(next);
                setRestaurantName(next.name);
              }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ReportsPanel({ report }: { report: OwnerReport }) {
  return (
    <div className="mt-6 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard title="Today sales" value={formatRupee(report.today.salesTotal)} detail={`${report.today.paidOrders} paid · ${report.today.unpaidOrders} unpaid`} />
        <StatCard title="7-day sales" value={formatRupee(report.week.salesTotal)} detail={`${report.week.orders} orders · ${formatRupee(report.week.unpaidTotal)} open`} />
      </div>
      <section className="rounded-3xl border border-neutral-200 bg-white px-5 py-5">
        <h2 className="text-xl font-semibold tracking-tight">Top items today</h2>
        {report.today.topItems.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-600">No kitchen tickets yet today.</p>
        ) : (
          <ul className="mt-4 space-y-2 text-sm">
            {report.today.topItems.map((item) => (
              <li key={item.name} className="flex justify-between gap-3">
                <span>{item.name}</span>
                <span className="font-semibold">{item.qty}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-3xl border border-neutral-200 bg-white px-5 py-5">
        <h2 className="text-xl font-semibold tracking-tight">All-time snapshot</h2>
        <p className="mt-2 text-sm text-neutral-600">
          {report.all.orders} orders · {formatRupee(report.all.salesTotal)} paid · {formatRupee(report.all.unpaidTotal)} unpaid
        </p>
      </section>
    </div>
  );
}

function QrPanel({
  tables,
  origin,
}: {
  tables: { table: string; label: string; menuUrl: string }[];
  origin: string;
}) {
  return (
    <section className="mt-6 rounded-3xl border border-neutral-200 bg-white px-5 py-5">
      <h2 className="text-xl font-semibold tracking-tight">Table QR codes</h2>
      <p className="mt-1 text-sm text-neutral-600">Print and stick on each table. Guest scans to open that table’s menu.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {tables.map((table) => {
          const href = origin ? `${origin}${table.menuUrl}` : table.menuUrl;
          return (
            <article key={table.table} className="rounded-2xl border border-neutral-200 px-4 py-4 text-center">
              <p className="font-semibold">{table.label}</p>
              <div className="mt-3">
                <OwnerQr value={href} label={`Menu QR for ${table.label}`} />
              </div>
              <p className="mt-3 break-all text-xs text-neutral-500">{href}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function StatCard({ title, value, detail }: { title: string; detail: string; value: string }) {
  return (
    <article className="rounded-3xl border border-neutral-200 bg-white px-5 py-5">
      <p className="text-sm text-neutral-500">{title}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-sm text-neutral-600">{detail}</p>
    </article>
  );
}

function Gate({
  title,
  detail,
  href,
  action,
}: {
  title: string;
  detail: string;
  href: string;
  action: string;
}) {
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
