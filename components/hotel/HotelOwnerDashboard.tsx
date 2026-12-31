"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { useHotelCountNotify, useHotelNotify, useHotelRequestNotify } from "@/lib/hotel-notify";
import { useBrowserOrigin } from "@/lib/use-guest-session";
import { useRouter } from "next/navigation";
import { HotelOwnerMenuPanel } from "@/components/hotel/HotelOwnerMenuPanel";
import { HotelOwnerOrdersPanel } from "@/components/hotel/HotelOwnerOrdersPanel";
import { HotelOwnerOverview } from "@/components/hotel/HotelOwnerOverview";
import { HotelOwnerAnalyticsPanel } from "@/components/hotel/HotelOwnerAnalytics";
import type { HotelOwnerAnalytics } from "@/lib/hotel-owner-analytics";
import { HotelOwnerQrPanel } from "@/components/hotel/HotelOwnerQrPanel";
import { HotelOwnerReportsPanel } from "@/components/hotel/HotelOwnerReportsPanel";
import { HotelOwnerAuditPanel } from "@/components/hotel/HotelOwnerAuditPanel";
import { HotelOwnerAddHotelPanel } from "@/components/hotel/HotelOwnerAddHotelPanel";
import { HotelOwnerFeedbackPanel } from "@/components/hotel/HotelOwnerFeedbackPanel";
import { HotelRoomRequestsPanel } from "@/components/hotel/HotelRoomRequestsPanel";
import {
  HotelOwnerControlPanel,
  type HotelControlSettings,
} from "@/components/hotel/HotelOwnerControlPanel";
import { HotelOwnerRoomsPanel } from "@/components/hotel/HotelOwnerRoomsPanel";
import { HotelOwnerStaysPanel } from "@/components/hotel/HotelOwnerStaysPanel";
import { HotelOwnerSheetPanel } from "@/components/hotel/HotelOwnerSheetPanel";
import { HotelOwnerBillsPanel, type HotelOwnerBillRow } from "@/components/hotel/HotelOwnerBillsPanel";
import { HotelOwnerGuestsPanel } from "@/components/hotel/HotelOwnerGuestsPanel";
import { type HotelTodayDesk } from "@/components/hotel/HotelOwnerTodayDesk";
import { HotelOwnerAlertsPanel, type HotelOwnerAlert } from "@/components/hotel/HotelOwnerAlertsPanel";
import { HotelOwnerPlanPanel } from "@/components/hotel/HotelOwnerPlanPanel";
import type { HotelRoomRevenue } from "@/components/hotel/HotelOwnerRevenuePanel";
import type { HotelRoomType } from "@/lib/demo-hotel";
import { HotelOwnerShell, type HotelOwnerTab } from "@/components/hotel/HotelOwnerShell";
import { hotelOwnerHref, loginHref } from "@/lib/paths";
import { Gate, readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { responseError, safeReadJson } from "@/lib/hotel-owner-error";

type StaffUser = {
  email: string;
  role: string;
  slug: string;
  name: string;
  venue?: string;
};

type HotelRoom = {
  roomLabel: string;
  roomType?: string;
  roomToken: string;
  guestNameMasked: string;
  wifiName: string;
  qrPath: string;
  checkInAt?: string;
  checkOutAt?: string;
};

type Summary = {
  hotel: { name: string; reception: string };
  rooms: {
    total: number;
    active: number;
    ended: number;
    dirty: number;
    cleaning: number;
    ready: number;
    vacant?: number;
    occupancyPercent?: number;
    checkInsToday?: number;
    checkOutsToday?: number;
  };
  orders: {
    open: number;
    received: number;
    preparing: number;
    ready: number;
    todayCount: number;
    todaySalesLabel: string;
    topItems: { name: string; qty: number }[];
  };
  folio?: {
    settledTodayCount: number;
    settledTodayLabel: string;
    openRemainingLabel: string;
  };
  reports?: {
    occupancyPercent: number;
    roomsTotal: number;
    roomsOccupied: number;
    roomsVacant: number;
    checkInsToday: number;
    checkOutsToday: number;
    housekeepingDirty: number;
    housekeepingCleaning: number;
    housekeepingReady: number;
    pendingKitchen: number;
    kitchenReceived: number;
    kitchenPreparing: number;
    kitchenReady: number;
    roomServiceOrdersToday: number;
    roomServiceSalesTodayLabel: string;
    topItemsToday: { name: string; qty: number }[];
    folioSettledTodayCount: number;
    folioSettledTodayLabel: string;
    folioOpenRemainingLabel: string;
    asOf: string;
  };
  analytics?: HotelOwnerAnalytics;
  desk?: HotelTodayDesk & { openRequestsCount?: number; alerts: HotelOwnerAlert[]; bills: HotelOwnerBillRow[] };
  revenue?: HotelRoomRevenue;
};

export function HotelOwnerDashboard({ slug }: { slug: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [hotelName, setHotelName] = useState("");
  const [rooms, setRooms] = useState<HotelRoom[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [settings, setSettings] = useState<HotelControlSettings | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<HotelOwnerTab>("dashboard");
  const [alertsOpen, setAlertsOpen] = useState(false);
  const origin = useBrowserOrigin();
  const ownerReady = Boolean(staff && staff.venue === "hotel" && staff.role === "owner" && summary);
  useHotelRequestNotify(slug, ownerReady);
  useHotelNotify(
    (summary?.desk?.alerts || []).filter((alert) => alert.id !== "orders").map((alert) => `alert:${alert.id}`),
    ownerReady,
  );
  useHotelCountNotify(summary?.orders.open ?? 0, ownerReady);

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
    const sessionData = await safeReadJson<{ user?: StaffUser }>(sessionRes);
    if (
      sessionData?.user?.venue === "hotel" &&
      sessionData.user.role === "owner" &&
      sessionData.user.slug &&
      sessionData.user.slug !== slug
    ) {
      router.replace(hotelOwnerHref(sessionData.user.slug));
      return;
    }
    if (!sessionData?.user) {
      setStaff(null);
      setReady(true);
      return;
    }
    setStaff(sessionData.user);
    if (sessionData.user.venue !== "hotel" || sessionData.user.role !== "owner") {
      setReady(true);
      return;
    }
    if (sessionData.user.slug !== slug) {
      setReady(true);
      return;
    }

    const [roomsRes, summaryRes, settingsRes] = await Promise.all([
      fetch(`/api/hotel-owner/rooms?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      }),
      fetch(`/api/hotel-owner/summary?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      }),
      fetch(`/api/hotel-owner/settings?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      }),
    ]);

    if ([roomsRes, summaryRes, settingsRes].some((r) => r.status === 401 || r.status === 403)) {
      const denied = [roomsRes, summaryRes, settingsRes].find((r) => r.status === 401 || r.status === 403);
      setError(
        denied?.status === 401
          ? "Your session has expired. Please sign in again."
          : "You don't have permission to access the hotel dashboard.",
      );
      setReady(true);
      return;
    }

    const roomsData = await safeReadJson<{ hotel?: { name: string; rooms: HotelRoom[] } }>(roomsRes);
    const summaryData = await safeReadJson<{ summary?: Summary }>(summaryRes);
    const settingsData = await safeReadJson<{ settings?: HotelControlSettings }>(settingsRes);

    if (!roomsRes.ok || !roomsData?.ok || !roomsData.hotel) {
      setError(responseError(roomsRes, roomsData, "Couldn't load rooms right now. Please refresh."));
      setReady(true);
      return;
    }
    if (!summaryRes.ok || !summaryData?.ok || !summaryData.summary) {
      setError(responseError(summaryRes, summaryData, "Couldn't load the dashboard summary right now. Please refresh."));
      setReady(true);
      return;
    }
    if (!settingsRes.ok || !settingsData?.ok || !settingsData.settings) {
      setError(responseError(settingsRes, settingsData, "Couldn't load hotel settings right now. Please refresh."));
      setReady(true);
      return;
    }

    setHotelName(roomsData.hotel.name);
    setRooms(roomsData.hotel.rooms);
    setSummary(summaryData.summary);
    setSettings({
      name: settingsData.settings.name,
      reception: settingsData.settings.reception,
      phone: settingsData.settings.phone || "",
      address: settingsData.settings.address || "",
      roomServiceOpen: settingsData.settings.roomServiceOpen !== false,
      checkInTime: settingsData.settings.checkInTime || "14:00",
      checkOutTime: settingsData.settings.checkOutTime || "11:00",
      prepTimeLabel: settingsData.settings.prepTimeLabel || "~20–25 min",
      disabledServices: settingsData.settings.disabledServices || [],
      roomRates: settingsData.settings.roomRates || defaultRoomRates(),
      gstPercent: settingsData.settings.gstPercent ?? 5,
      gstin: settingsData.settings.gstin || "",
    });
    setError("");
    setReady(true);
  }, [router, slug]);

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
        title="Hotel owner sign-in needed"
        detail="Sign in with the hotel owner account for full property admin."
        href={loginHref()}
        action="Go to staff login"
      />
    );
  }

  if (staff.venue !== "hotel" || staff.role !== "owner") {
    return (
      <Gate
        title="Hotel owner only"
        detail="This admin is for hotel owners. Other staff use Front desk, Room service, or Housekeeping."
        href={loginHref()}
        action="Back to staff login"
      />
    );
  }

  const alerts = summary?.desk?.alerts.length ?? 0;

  return (
    <HotelOwnerShell
      hotelName={hotelName}
      staffName={staff.name}
      alerts={alerts}
      openRequests={summary?.desk?.openRequestsCount ?? 0}
      slug={slug}
      tab={tab}
      onTab={setTab}
      onLogout={() => void logout()}
      onAlerts={() => setAlertsOpen((open) => !open)}
    >
      {alertsOpen ? (
        <HotelOwnerAlertsPanel
          alerts={summary?.desk?.alerts || []}
          onClose={() => setAlertsOpen(false)}
          onGo={(next) => {
            setTab(next);
            setAlertsOpen(false);
          }}
        />
      ) : null}
      {error ? (
        <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {tab === "dashboard" && summary ? (
        <HotelOwnerOverview
          slug={slug}
          summary={summary}
          onGoSheet={() => setTab("sheet")}
          onGoStays={() => setTab("stays")}
          onGoBills={() => setTab("bills")}
          onGoOrders={() => setTab("orders")}
          onGoRequests={() => setTab("requests")}
          onGoAnalytics={() => setTab("analytics")}
        />
      ) : null}
      {tab === "analytics" ? (
        <HotelOwnerAnalyticsPanel slug={slug} onOpenGuests={() => setTab("guests")} />
      ) : null}
      {tab === "reports" && summary?.reports ? (
        <HotelOwnerReportsPanel
          slug={slug}
          reports={summary.reports}
          hotelName={hotelName}
          onGoStays={() => setTab("stays")}
          onGoOrders={() => setTab("orders")}
        />
      ) : null}
      {tab === "stays" ? <HotelOwnerStaysPanel slug={slug} origin={origin} /> : null}
      {tab === "guests" ? <HotelOwnerGuestsPanel slug={slug} hotelName={hotelName} /> : null}
      {tab === "bills" ? (
        <HotelOwnerBillsPanel slug={slug} hotelName={hotelName} bills={summary?.desk?.bills || []} onOpenStays={() => setTab("stays")} />
      ) : null}
      {tab === "sheet" ? <HotelOwnerSheetPanel slug={slug} hotelName={hotelName} /> : null}
      {tab === "rooms" ? (
        <HotelOwnerRoomsPanel slug={slug} origin={origin} onChanged={() => void load()} />
      ) : null}
      {tab === "orders" ? <HotelOwnerOrdersPanel slug={slug} /> : null}
      {tab === "menu" ? <HotelOwnerMenuPanel slug={slug} /> : null}
      {tab === "qr" ? (
        <HotelOwnerQrPanel slug={slug} rooms={rooms} origin={origin} onChanged={() => void load()} />
      ) : null}
      {tab === "control" && settings ? (
        <HotelOwnerControlPanel
          slug={slug}
          settings={settings}
          onSaved={(next) => {
            setSettings(next);
            setHotelName(next.name);
            void load();
          }}
        />
      ) : null}
      {tab === "feedback" ? <HotelOwnerFeedbackPanel slug={slug} /> : null}
      {tab === "requests" ? <HotelRoomRequestsPanel slug={slug} tone="owner" /> : null}
      {tab === "audit" ? <HotelOwnerAuditPanel slug={slug} /> : null}
      {tab === "hotels" ? (
        <HotelOwnerAddHotelPanel
          slug={slug}
          onHotelRenamed={(nextName) => { setHotelName(nextName); void load(); }}
        />
      ) : null}
      {tab === "plan" ? <HotelOwnerPlanPanel slug={slug} /> : null}
    </HotelOwnerShell>
  );
}

function defaultRoomRates(): Record<HotelRoomType, number> {
  return {
    Standard: 2999,
    Deluxe: 4499,
    Suite: 6999,
    Family: 5499,
    Premium: 5999,
  };
}
