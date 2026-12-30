"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MenuItem } from "@/lib/demo-menu";
import type { OwnerReport } from "@/lib/owner-reports";
import { downloadOwnerReport } from "@/lib/owner-export";
import { hotelOwnerHref, kitchenHref, loginHref, receptionHref, waiterHref } from "@/lib/paths";
import { OwnerCashierPanel } from "@/components/owner/OwnerCashierPanel";
import { OwnerFloorPanel } from "@/components/owner/OwnerFloorPanel";
import { OwnerHome } from "@/components/owner/OwnerHome";
import { OwnerInventoryPanel } from "@/components/owner/OwnerInventoryPanel";
import { OwnerStockMoves } from "@/components/owner/OwnerStockMoves";
import { OwnerKitchenPanel } from "@/components/owner/OwnerKitchenPanel";
import { OwnerOffersPanel } from "@/components/owner/OwnerOffersPanel";
import { OwnerReservePanel } from "@/components/owner/OwnerReservePanel";
import { OwnerMenuEditor } from "@/components/owner/OwnerMenuEditor";
import { OwnerCustomersPanel } from "@/components/owner/OwnerCustomersPanel";
import { OwnerMenuTools } from "@/components/owner/OwnerMenuTools";
import { OwnerOpsPanels } from "@/components/owner/OwnerOpsPanels";
import { OwnerStaffManage } from "@/components/owner/OwnerStaffManage";
import { OwnerTablesManage } from "@/components/owner/OwnerTablesManage";
import {
  OwnerAnalyticsPanel,
  OwnerOrdersPanel,
  OwnerQrPanel,
  OwnerReportsPanel,
} from "@/components/owner/OwnerPanels";
import { OwnerSettingsForm, type OwnerSettings } from "@/components/owner/OwnerSettingsForm";
import { OwnerGatewayForm } from "@/components/owner/OwnerGatewayForm";
import { OwnerShell, type OwnerTab } from "@/components/owner/OwnerShell";
import { startClientPoll } from "@/lib/client-poll";
import { useBrowserOrigin } from "@/lib/use-guest-session";

type StaffUser = {
  email: string;
  role: string;
  slug: string;
  name: string;
  venue?: string;
};

export function OwnerDashboard({ slug }: { slug: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [restaurantName, setRestaurantName] = useState("");
  const [settings, setSettings] = useState<OwnerSettings | null>(null);
  const [report, setReport] = useState<OwnerReport | null>(null);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<OwnerTab>("dashboard");
  const origin = useBrowserOrigin();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");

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
      fetch(
        `/api/owner/summary?slug=${encodeURIComponent(slug)}${
          rangeFrom && rangeTo ? `&from=${encodeURIComponent(rangeFrom)}&to=${encodeURIComponent(rangeTo)}` : ""
        }`,
        {
          cache: "no-store",
          credentials: "same-origin",
        },
      ),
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
      restaurant?: { name: string; upiId?: string; open?: boolean; gstPercent?: number; gstin?: string; openTime?: string; closeTime?: string };
      report?: OwnerReport;
    };
    const menuData = (await menuRes.json()) as {
      ok?: boolean;
      error?: string;
      items?: MenuItem[];
      categories?: string[];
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
      gstPercent: summaryData.restaurant?.gstPercent || 0,
      gstin: summaryData.restaurant?.gstin || "",
      openTime: summaryData.restaurant?.openTime || "",
      closeTime: summaryData.restaurant?.closeTime || "",
    });
    setReport(summaryData.report);
    setItems(menuData.items || []);
    setCategories(menuData.categories || []);
    setError("");
    setReady(true);
  }, [rangeFrom, rangeTo, router, slug]);

  useEffect(() => startClientPoll(load, 8000), [load]);

  async function logout() {
    await fetch("/api/staff/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
    });
    router.replace(loginHref());
  }

  if (!ready) return <div className="min-h-dvh bg-[#f4f6fb]" />;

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
        href={staff.role === "kitchen" ? kitchenHref(slug) : staff.role === "waiter" ? waiterHref(slug) : receptionHref(slug)}
        action={staff.role === "kitchen" ? "Open kitchen board" : staff.role === "waiter" ? "Open waiter screen" : "Open reception board"}
      />
    );
  }

  return (
    <OwnerShell
      restaurantName={restaurantName}
      staffName={staff.name}
      openTickets={report?.openTickets || 0}
      tab={tab}
      onTab={setTab}
      onLogout={() => void logout()}
      onExport={report ? () => downloadOwnerReport(report) : undefined}
    >
      {error ? (
        <p className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : null}

      {tab === "dashboard" && report ? (
        <OwnerHome
          report={report}
          soldOut={items.filter((item) => item.soldOut)}
          from={from}
          to={to}
          onFrom={setFrom}
          onTo={setTo}
          onApplyRange={() => {
            if (!from || !to) {
              setError("Choose both dates.");
              return;
            }
            if (from > to) {
              setError("From date must be on or before the to date.");
              return;
            }
            setError("");
            setRangeFrom(from);
            setRangeTo(to);
          }}
          onClearRange={() => {
            setFrom("");
            setTo("");
            setRangeFrom("");
            setRangeTo("");
          }}
          onOpen={setTab}
        />
      ) : null}
      {tab === "menu" ? (
        <div className="space-y-4">
          <OwnerMenuTools slug={slug} items={items} categories={categories} onChanged={() => void load()} />
          <OwnerMenuEditor slug={slug} items={items} categories={categories} onChanged={() => void load()} />
        </div>
      ) : null}
      {tab === "tables" && report ? <OwnerTablesManage slug={slug} report={report} onChanged={() => void load()} /> : null}
      {tab === "floor" ? <OwnerFloorPanel slug={slug} /> : null}
      {tab === "offers" ? <OwnerOffersPanel slug={slug} /> : null}
      {tab === "inventory" ? (
        <div className="space-y-4">
          <OwnerInventoryPanel slug={slug} />
          <OwnerStockMoves slug={slug} />
        </div>
      ) : null}
      {tab === "reservations" ? <OwnerReservePanel slug={slug} /> : null}
      {tab === "orders" && report ? (
        <OwnerOrdersPanel slug={slug} report={report} onCashier={() => setTab("cashier")} onChanged={() => void load()} />
      ) : null}
      {tab === "customers" && report ? <OwnerCustomersPanel slug={slug} report={report} /> : null}
      {tab === "kitchen" ? (
        <OwnerKitchenPanel slug={slug} restaurantName={restaurantName} onChanged={() => void load()} />
      ) : null}
      {tab === "cashier" ? (
        <OwnerCashierPanel slug={slug} restaurantName={restaurantName} gstin={settings?.gstin || ""} onChanged={() => void load()} />
      ) : null}
      {tab === "requests" ? <OwnerOpsPanels slug={slug} mode="requests" /> : null}
      {tab === "feedback" ? <OwnerOpsPanels slug={slug} mode="feedback" /> : null}
      {tab === "audit" ? <OwnerOpsPanels slug={slug} mode="audit" /> : null}
      {tab === "analytics" && report ? <OwnerAnalyticsPanel report={report} /> : null}
      {tab === "reports" && report ? <OwnerReportsPanel report={report} /> : null}
      {tab === "qr" && report ? <OwnerQrPanel tables={report.tables.filter((table) => table.active !== false)} origin={origin} /> : null}
      {tab === "staff" ? (
        <OwnerStaffManage slug={slug} onKitchen={() => setTab("kitchen")} onCashier={() => setTab("cashier")} />
      ) : null}
      {tab === "settings" && settings ? (
        <>
          <OwnerSettingsForm
            slug={slug}
            settings={settings}
            onSaved={(next) => {
              setSettings(next);
              setRestaurantName(next.name);
            }}
          />
          <OwnerGatewayForm slug={slug} />
        </>
      ) : null}
    </OwnerShell>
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
    <div className="min-h-dvh bg-white text-slate-900">
      <div className="mx-auto w-full max-w-md px-6 py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{detail}</p>
        <Link
          href={href}
          className="mt-8 flex h-12 w-full items-center justify-center rounded-full bg-[#7c5cfc] text-sm font-semibold text-white"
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
