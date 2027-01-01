"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { HotelOwnerBoardsMenu } from "@/components/hotel/HotelOwnerBoardsMenu";
import { HotelOwnerHotelSwitch } from "@/components/hotel/HotelOwnerHotelSwitch";
import { HotelOwnerNavIcon } from "@/components/hotel/HotelOwnerNavIcon";
import { HotelOwnerNotificationsMenu } from "@/components/hotel/HotelOwnerNotificationsMenu";
import { HotelOwnerProfileMenu } from "@/components/hotel/HotelOwnerProfileMenu";
import type { HotelOwnerAlert } from "@/components/hotel/HotelOwnerAlertsPanel";
import { HotelSoundButton } from "@/components/hotel/HotelSoundButton";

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
  | "hotels"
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
  { id: "hotels", label: "Add hotel" },
  { id: "plan", label: "Plan" },
];

const NAV_GROUPS: { label: string; tabs: HotelOwnerTab[] }[] = [
  { label: "Overview", tabs: ["dashboard", "analytics", "reports"] },
  { label: "Front desk", tabs: ["stays", "guests", "bills", "sheet", "rooms"] },
  { label: "Dining & service", tabs: ["orders", "menu", "requests", "feedback"] },
  { label: "Property", tabs: ["qr", "control", "audit", "hotels", "plan"] },
];

const TAB_LABEL: Record<HotelOwnerTab, string> = Object.fromEntries(
  HOTEL_OWNER_TABS.map((t) => [t.id, t.label]),
) as Record<HotelOwnerTab, string>;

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
  qr: { title: "QR Codes", detail: "Room door stickers and in-house restaurant table QRs." },
  control: { title: "Control", detail: "Hotel profile, room-service switch, and staff logins." },
  feedback: { title: "Feedback", detail: "Guest ratings sent from the room QR." },
  requests: { title: "Requests", detail: "Towel, water, and housekeeping from guest rooms." },
  audit: { title: "Audit", detail: "Who changed stays, bills, staff, and settings." },
  hotels: { title: "Add hotel", detail: "Launch a new hotel property and switch between branches." },
  plan: { title: "Plan", detail: "Software subscription, invoices, and payment references." },
};

function hotelMonogram(name: string) {
  const words = (name || "Hotel")
    .replace(/[^A-Za-z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter((w) => w && !/^(the|a|an|hotel|resort)$/i.test(w));
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (name || "H").slice(0, 2).toUpperCase();
}

export function HotelOwnerShell({
  hotelName,
  staffName,
  alerts,
  openRequests = 0,
  slug,
  tab,
  onTab,
  onLogout,
  onRefresh,
  children,
}: {
  hotelName: string;
  staffName: string;
  alerts: HotelOwnerAlert[];
  openRequests?: number;
  slug: string;
  tab: HotelOwnerTab;
  onTab: (tab: HotelOwnerTab) => void;
  onLogout: () => void;
  onRefresh?: () => void;
  children: ReactNode;
}) {
  const hour = new Date().getHours();
  const monogram = hotelMonogram(hotelName);
  const dateLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
  const headingTitle = tab === "dashboard" ? greetingForHour(hour) : PAGE_COPY[tab].title;
  const headingDetail = PAGE_COPY[tab].detail;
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
      <aside className="hotel-owner-nav ho-sidebar sticky top-0 hidden h-dvh w-[262px] shrink-0 flex-col overflow-hidden px-3.5 py-5 lg:flex">
        <div className="ho-brand-card">
          <div className="ho-brand-crest" aria-hidden>
            {monogram}
            <span className="ho-brand-live" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="ho-brand-name truncate">{hotelName || "Hotel"}</p>
            <p className="ho-brand-sub">
              <span>Hotel OS</span>
            </p>
          </div>
        </div>
        <nav className="ho-sidebar-nav flex flex-1 flex-col gap-4 overflow-y-auto pb-2" aria-label="Hotel admin">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-0.5">
              <p className="ho-nav-group-label">{group.label}</p>
              {group.tabs.map((id) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => onTab(id)}
                    className={`ho-nav-item ${active ? "is-active" : ""}`}
                  >
                    <HotelOwnerNavIcon tab={id} active={active} />
                    <span className="flex-1 truncate">{TAB_LABEL[id]}</span>
                    {id === "requests" && openRequests > 0 ? (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ef4444] px-1.5 text-[10px] font-extrabold text-white shadow-sm">
                        {openRequests}
                      </span>
                    ) : active ? (
                      <span className="ho-nav-active-dot" aria-hidden />
                    ) : null}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="ho-nav-foot">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
            QorMenu OS
          </span>
          <span className="uppercase tracking-wider text-[9.5px] text-indigo-500">Live</span>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="ho-top ho-hdr-shell border-b border-[#e8ecf4] bg-white/95 px-4 py-3 backdrop-blur-sm md:px-7">
          <div className="ho-top-copy flex min-w-0 items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="ho-title-icon" aria-hidden>
                <HotelOwnerNavIcon tab={tab} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="ho-page-title truncate">{headingTitle}</h1>
                  <span className="ho-date-pill">
                    <span className="ho-date-dot" aria-hidden />
                    {dateLabel}
                  </span>
                </div>
                <p className="ho-top-sub mt-0.5 truncate text-xs font-medium text-[#64748b]">
                  {headingDetail}
                </p>
              </div>
            </div>
            <button type="button" onClick={onLogout} className="ho-signout-mobile shrink-0 rounded-full border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] lg:hidden">
              Sign out
            </button>
          </div>
          <div className="ho-top-actions ho-hdr-right">
            <HotelOwnerHotelSwitch slug={slug} onAddHotel={() => onTab("hotels")} />
            <HotelOwnerBoardsMenu slug={slug} />
            <span className="ho-hdr-sep" aria-hidden />
            <HotelSoundButton iconOnly />
            <HotelOwnerNotificationsMenu
              slug={slug}
              alerts={alerts}
              onGo={onTab}
              onRefresh={onRefresh}
            />
            <span className="ho-hdr-sep ho-top-profile" aria-hidden />
            <HotelOwnerProfileMenu
              staffName={staffName}
              hotelName={hotelName}
              onGo={onTab}
              onLogout={onLogout}
            />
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
