"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HotelOwnerMenuPanel } from "@/components/hotel/HotelOwnerMenuPanel";
import { HotelOwnerOrdersPanel } from "@/components/hotel/HotelOwnerOrdersPanel";
import { HotelOwnerOverview } from "@/components/hotel/HotelOwnerOverview";
import { HotelOwnerQrPanel } from "@/components/hotel/HotelOwnerQrPanel";
import { HotelOwnerReportsPanel } from "@/components/hotel/HotelOwnerReportsPanel";
import { HotelOwnerAuditPanel } from "@/components/hotel/HotelOwnerAuditPanel";
import {
  HotelOwnerControlPanel,
  type HotelControlSettings,
} from "@/components/hotel/HotelOwnerControlPanel";
import { HotelOwnerRoomsPanel } from "@/components/hotel/HotelOwnerRoomsPanel";
import { HotelOwnerStaysPanel } from "@/components/hotel/HotelOwnerStaysPanel";
import { frontDeskHref, loginHref, ownerHref, roomServiceHref } from "@/lib/paths";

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
};

type Tab =
  | "overview"
  | "reports"
  | "stays"
  | "rooms"
  | "orders"
  | "menu"
  | "qr"
  | "control"
  | "audit";

const TABS = [
  ["overview", "Overview"],
  ["reports", "Reports"],
  ["stays", "Stays"],
  ["rooms", "Rooms"],
  ["orders", "Orders"],
  ["menu", "Menu"],
  ["qr", "Room QR"],
  ["control", "Control"],
  ["audit", "Audit"],
] as const;

export function HotelOwnerDashboard({ slug }: { slug: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [hotelName, setHotelName] = useState("");
  const [rooms, setRooms] = useState<HotelRoom[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [settings, setSettings] = useState<HotelControlSettings | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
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
    if (sessionData.user.venue === "restaurant" && sessionData.user.role === "owner") {
      router.replace(ownerHref(slug));
      return;
    }
    if (sessionData.user.venue !== "hotel" || sessionData.user.role !== "owner") {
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
      setError("Hotel owner access required.");
      setReady(true);
      return;
    }

    const roomsData = (await roomsRes.json()) as {
      ok?: boolean;
      error?: string;
      hotel?: { name: string; rooms: HotelRoom[] };
    };
    const summaryData = (await summaryRes.json()) as {
      ok?: boolean;
      error?: string;
      summary?: Summary;
    };
    const settingsData = (await settingsRes.json()) as {
      ok?: boolean;
      error?: string;
      settings?: HotelControlSettings;
    };

    if (!roomsRes.ok || !roomsData.ok || !roomsData.hotel) {
      setError(roomsData.error || "Could not load hotel rooms.");
      setReady(true);
      return;
    }
    if (!summaryRes.ok || !summaryData.ok || !summaryData.summary) {
      setError(summaryData.error || "Could not load summary.");
      setReady(true);
      return;
    }
    if (!settingsRes.ok || !settingsData.ok || !settingsData.settings) {
      setError(settingsData.error || "Could not load settings.");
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
    });
    setError("");
    setReady(true);
  }, [router, slug]);

  useEffect(() => {
    setOrigin(window.location.origin);
    void load();
    const tick = window.setInterval(() => void load(), 8000);
    return () => window.clearInterval(tick);
  }, [load]);

  async function logout() {
    await fetch("/api/staff/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
    });
    router.replace(loginHref());
  }

  if (!ready) return <div className="hotel-admin" />;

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
        detail="This admin is for hotel owners. Other staff use Front desk or Room service."
        href={loginHref()}
        action="Back to staff login"
      />
    );
  }

  const occupied = summary?.rooms.active ?? 0;
  const total = summary?.rooms.total ?? rooms.length;
  const occupancy = summary?.rooms.occupancyPercent ?? 0;

  return (
    <div className="hotel-admin">
      <div className="ha-shell">
        <header className="ha-hero hotel-fade-up px-5 py-6 sm:px-7">
          <div className="relative z-[1] flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-xl">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-[color:var(--ha-accent)]">
                Property admin
              </p>
              <h1 className="ha-display mt-2 text-[2.15rem] leading-[1.05] tracking-tight text-[color:var(--ha-ink)] sm:text-[2.65rem]">
                {hotelName || "Hotel"}
              </h1>
              <p className="mt-3 text-sm leading-6 text-[color:var(--ha-muted)]">
                {staff.name} · owner · {occupied} occupied / {total} rooms · {occupancy}% occupancy
              </p>
              {settings?.address ? (
                <p className="mt-1 text-xs text-[color:var(--ha-muted)]">{settings.address}</p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={frontDeskHref(slug)} className="ha-btn">
                Front desk
              </Link>
              <Link href={roomServiceHref(slug)} className="ha-btn">
                Room service
              </Link>
              <button type="button" onClick={() => void logout()} className="ha-btn">
                Sign out
              </button>
            </div>
          </div>

          <nav
            className="relative z-[1] mt-6 flex gap-1 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label="Hotel admin"
          >
            {TABS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className="ha-tab shrink-0"
              >
                {label}
              </button>
            ))}
          </nav>
        </header>

        {error ? (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <div className="hotel-fade-up-delay-1">
          {tab === "overview" && summary ? (
            <HotelOwnerOverview
              summary={summary}
              onGoStays={() => setTab("stays")}
              onGoRooms={() => setTab("rooms")}
              onGoOrders={() => setTab("orders")}
              onGoReports={() => setTab("reports")}
            />
          ) : null}
          {tab === "reports" && summary?.reports ? (
            <HotelOwnerReportsPanel
              reports={summary.reports}
              onGoStays={() => setTab("stays")}
              onGoOrders={() => setTab("orders")}
            />
          ) : null}
          {tab === "stays" ? <HotelOwnerStaysPanel slug={slug} origin={origin} /> : null}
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
          {tab === "audit" ? <HotelOwnerAuditPanel slug={slug} /> : null}
        </div>
      </div>
    </div>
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
    <div className="hotel-admin">
      <div className="ha-shell flex min-h-dvh items-center justify-center">
        <div className="ha-surface w-full max-w-md px-6 py-10 text-center hotel-fade-up">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[color:var(--ha-accent)]">
            Hotel admin
          </p>
          <h1 className="ha-display mt-3 text-3xl tracking-tight">{title}</h1>
          <p className="mt-3 text-sm leading-6 text-[color:var(--ha-muted)]">{detail}</p>
          <Link href={href} className="ha-btn ha-btn-accent mt-8 w-full">
            {action}
          </Link>
        </div>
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
