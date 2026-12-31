"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { BackToWebsite } from "@/components/BackToWebsite";
import { HotelOwnerHotelSwitch } from "@/components/hotel/HotelOwnerHotelSwitch";
import { HotelOwnerNavIcon } from "@/components/hotel/HotelOwnerNavIcon";
import { HotelSoundButton } from "@/components/hotel/HotelSoundButton";
import { frontDeskHref, housekeepingHref, roomServiceHref } from "@/lib/paths";

export type HotelOwnerTab =
  | "dashboard"
  | "analytics"
  | "reports"
  | "stays"
  | "guests"
  | "bills"
  | "sheet"
  | "rooms"
  | "orders"
  | "menu"
  | "qr"
  | "control"
  | "feedback"
  | "requests"
  | "audit"
  | "plan";

export const HOTEL_OWNER_TABS: { id: HotelOwnerTab; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "analytics", label: "Analytics" },
  { id: "reports", label: "Reports" },
  { id: "stays", label: "Stays" },
  { id: "guests", label: "Guests" },
  { id: "bills", label: "Bills" },
  { id: "sheet", label: "Room booking" },
  { id: "rooms", label: "Rooms" },
  { id: "orders", label: "Orders" },
  { id: "menu", label: "Menu" },
  { id: "qr", label: "QR Codes" },
  { id: "control", label: "Control" },
  { id: "feedback", label: "Feedback" },
  { id: "requests", label: "Requests" },
  { id: "audit", label: "Audit" },
  { id: "plan", label: "Plan" },
];

function greetingForHour(hour: number) {
  if (hour < 12) return "Good Morning!";
  if (hour < 17) return "Good Afternoon!";
  return "Good Evening!";
}

const PAGE_COPY: Record<HotelOwnerTab, { title: string; detail: string }> = {
  dashboard: { title: "Dashboard", detail: "Here’s what’s happening at your hotel today." },
  analytics: { title: "Analytics", detail: "Room-service performance for this property." },
  reports: { title: "Reports", detail: "Live occupancy, stays, kitchen, and folio snapshot." },
  stays: { title: "Stays", detail: "Check in guests, manage parties, bills, and checkout." },
  guests: { title: "Guests", detail: "Guest directory, repeat stays, spend history, and 1-click WhatsApp." },
  bills: { title: "Bills", detail: "Open stay bills and searchable settled bill history." },
  sheet: { title: "Room booking", detail: "Book upcoming rooms and see which dates are taken." },
  rooms: { title: "Rooms", detail: "Inventory, room type, housekeeping, and door QR." },
  orders: { title: "Orders", detail: "Room-service tickets charged to the guest stay." },
  menu: { title: "Menu", detail: "What guests can order from the room QR." },
  qr: { title: "QR Codes", detail: "Door stickers that unlock each room menu." },
  control: { title: "Control", detail: "Hotel profile, room-service switch, and staff logins." },
  feedback: { title: "Feedback", detail: "Guest ratings sent from the room QR." },
  requests: { title: "Requests", detail: "Towel, water, and housekeeping from guest rooms." },
  audit: { title: "Audit", detail: "Who changed stays, bills, staff, and settings." },
  plan: { title: "Plan", detail: "Software subscription, invoices, and payment references." },
};

export function HotelOwnerShell({
  hotelName,
  staffName,
  alerts,
  openRequests = 0,
  slug,
  tab,
  onTab,
  onLogout,
  onAlerts,
  children,
}: {
  hotelName: string;
  staffName: string;
  alerts: number;
  openRequests?: number;
  slug: string;
  tab: HotelOwnerTab;
  onTab: (tab: HotelOwnerTab) => void;
  onLogout: () => void;
  onAlerts: () => void;
  children: ReactNode;
}) {
  const hour = new Date().getHours();
  const initial = (hotelName || "H").slice(0, 1).toUpperCase();
  const tabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = tabsRef.current;
    const active = root?.querySelector<HTMLElement>("[aria-current='page']");
    if (!root || !active) return;
    const rootBox = root.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    const left = root.scrollLeft + (activeBox.left - rootBox.left) - (root.clientWidth - activeBox.width) / 2;
    root.scrollTo({ left: Math.max(0, left), behavior: "auto" });
  }, [tab]);

  return (
    <div className="hotel-owner-admin flex min-h-dvh bg-[#f4f6fb] text-[#1f2430]">
      <aside className="hotel-owner-nav sticky top-0 hidden h-dvh w-[260px] shrink-0 flex-col overflow-hidden border-r border-[#eceef5] bg-white px-4 py-6 lg:flex">
        <div className="mb-7 flex items-center gap-3 px-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#7c5cfc] text-base font-bold text-white shadow-[0_8px_18px_rgba(124,92,252,0.28)]">
            {initial}
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-bold leading-5 tracking-tight">{hotelName || "Hotel"}</p>
            <p className="mt-0.5 text-xs font-medium text-[#8b93a7]">Hotel OS</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1.5 overflow-y-auto" aria-label="Hotel admin">
          {HOTEL_OWNER_TABS.map((entry) => {
            const active = tab === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onTab(entry.id)}
                className={`flex items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-[15px] font-semibold transition ${
                  active ? "bg-[#7c5cfc] text-white shadow-[0_10px_20px_rgba(124,92,252,0.22)]" : "text-[#3d4556] hover:bg-[#f6f4ff]"
                }`}
              >
                <HotelOwnerNavIcon tab={entry.id} active={active} />
                <span className="flex-1">{entry.label}</span>
                {entry.id === "requests" && openRequests > 0 ? (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#f07178] px-1.5 text-[11px] font-bold text-white">
                    {openRequests}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="ho-top flex flex-wrap items-center justify-between gap-3 border-b border-[#eceef5] bg-white px-4 py-4 md:px-7">
          <div className="ho-top-copy flex items-start justify-between gap-3">
            <div className="min-w-0">
              {tab === "dashboard" ? (
                <>
                  <h1 className="text-[22px] font-semibold tracking-tight">{greetingForHour(hour)}</h1>
                  <p className="ho-top-sub text-sm text-[#8b93a7]">{PAGE_COPY.dashboard.detail}</p>
                </>
              ) : (
                <>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7c5cfc]">Hotel admin</p>
                  <h1 className="mt-1 text-[22px] font-semibold tracking-tight">{PAGE_COPY[tab].title}</h1>
                  <p className="ho-top-sub text-sm text-[#8b93a7]">{PAGE_COPY[tab].detail}</p>
                </>
              )}
            </div>
            <button type="button" onClick={onLogout} className="ho-signout-mobile shrink-0 rounded-full border border-[#eceef5] bg-[#f7f8fc] px-3 py-2 text-sm font-semibold text-[#5d6578] lg:hidden">
              Sign out
            </button>
          </div>
          <div className="ho-top-actions flex flex-wrap items-center gap-3">
            <BackToWebsite className="rounded-full border border-[#eceef5] bg-[#f7f8fc] px-3 py-2 text-sm font-medium text-[#5d6578]" />
            <HotelOwnerHotelSwitch slug={slug} />
            <Link href={frontDeskHref(slug)} className="rounded-full border border-[#eceef5] bg-[#f7f8fc] px-3 py-2 text-sm font-medium text-[#5d6578]">
              Front desk
            </Link>
            <Link href={roomServiceHref(slug)} className="rounded-full border border-[#eceef5] bg-[#f7f8fc] px-3 py-2 text-sm font-medium text-[#5d6578]">
              Room service
            </Link>
            <Link href={housekeepingHref(slug)} className="rounded-full border border-[#eceef5] bg-[#f7f8fc] px-3 py-2 text-sm font-medium text-[#5d6578]">
              Housekeeping
            </Link>
            <HotelSoundButton className="rounded-full border border-[#eceef5] bg-[#f7f8fc] px-3 py-2 text-sm font-medium text-[#5d6578]" />
            <button type="button" onClick={onAlerts} className="relative rounded-full border border-[#eceef5] bg-[#f7f8fc] px-3 py-2 text-sm font-medium text-[#5d6578]">
              Alerts
              {alerts > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#f07178] px-1 text-[11px] font-bold text-white">
                  {alerts}
                </span>
              ) : null}
            </button>
            <span className="rounded-full border border-[#eceef5] bg-[#f7f8fc] px-3 py-2 text-sm font-medium text-[#5d6578]">
              {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
            </span>
            <span className="ho-top-hotel shrink-0 rounded-full border border-[#eceef5] bg-[#f7f8fc] px-3 py-2 text-sm font-semibold">{hotelName}</span>
            <div className="ho-top-profile flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#7c5cfc] text-sm font-bold text-white">
                {(staffName || "O").slice(0, 1)}
              </div>
              <div>
                <p className="text-sm font-semibold">{staffName || "Hotel Owner"}</p>
                <button type="button" onClick={onLogout} className="text-xs text-[#8b93a7]">
                  Sign out
                </button>
              </div>
            </div>
          </div>
        </header>

        <div ref={tabsRef} className="hotel-owner-nav ho-tabs sticky top-0 z-20 flex gap-2 overflow-x-auto border-b border-[#eceef5] bg-white px-4 py-2.5 lg:hidden">
          {HOTEL_OWNER_TABS.map((entry) => {
            const active = tab === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onTab(entry.id)}
                className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-[15px] font-semibold ${
                  active ? "bg-[#7c5cfc] text-white" : "bg-[#f4f6fb] text-[#3d4556]"
                }`}
              >
                <HotelOwnerNavIcon tab={entry.id} active={active} />
                <span className="flex-1">{entry.label}</span>
                {entry.id === "requests" && openRequests > 0 ? (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#f07178] px-1.5 text-[11px] font-bold text-white">
                    {openRequests}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <main className="min-w-0 flex-1 px-4 py-5 md:px-7">{children}</main>
      </div>
    </div>
  );
}
