"use client";

import type { ReactNode } from "react";
import { BackToWebsite } from "@/components/BackToWebsite";

export type OwnerTab =
  | "dashboard"
  | "menu"
  | "tables"
  | "orders"
  | "kitchen"
  | "cashier"
  | "analytics"
  | "reports"
  | "customers"
  | "qr"
  | "staff"
  | "settings"
  | "requests"
  | "feedback"
  | "audit"
  | "floor"
  | "offers"
  | "inventory"
  | "reservations";

const NAV: { id: OwnerTab; label: string; icon: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: "▣" },
  { id: "menu", label: "Menu", icon: "☰" },
  { id: "tables", label: "Tables", icon: "▦" },
  { id: "floor", label: "Floor", icon: "▦" },
  { id: "orders", label: "Orders", icon: "▤" },
  { id: "kitchen", label: "Kitchen", icon: "♨" },
  { id: "cashier", label: "Cashier", icon: "₹" },
  { id: "offers", label: "Offers", icon: "%" },
  { id: "inventory", label: "Inventory", icon: "▣" },
  { id: "reservations", label: "Reservations", icon: "◷" },
  { id: "analytics", label: "Analytics", icon: "◔" },
  { id: "reports", label: "Reports", icon: "▥" },
  { id: "customers", label: "Customers", icon: "☺" },
  { id: "qr", label: "QR Codes", icon: "▩" },
  { id: "requests", label: "Requests", icon: "✉" },
  { id: "feedback", label: "Feedback", icon: "★" },
  { id: "staff", label: "Staff", icon: "☺" },
  { id: "audit", label: "Audit", icon: "☰" },
  { id: "settings", label: "Settings", icon: "⚙" },
];

function greetingForHour(hour: number) {
  if (hour < 12) return "Good Morning!";
  if (hour < 17) return "Good Afternoon!";
  return "Good Evening!";
}

export function OwnerShell({
  restaurantName,
  staffName,
  openTickets,
  tab,
  onTab,
  onLogout,
  onExport,
  children,
}: {
  restaurantName: string;
  staffName: string;
  openTickets: number;
  tab: OwnerTab;
  onTab: (tab: OwnerTab) => void;
  onLogout: () => void;
  onExport?: () => void;
  children: ReactNode;
}) {
  const hour = new Date().getHours();
  const initial = (restaurantName || "R").slice(0, 1).toUpperCase();

  return (
    <div className="flex min-h-dvh bg-[#f4f6fb] text-[#1f2430]">
      <aside className="sticky top-0 hidden h-dvh w-[232px] shrink-0 flex-col overflow-hidden border-r border-[#eceef5] bg-white px-4 py-5 lg:flex">
        <div className="mb-6 flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7c5cfc] text-sm font-bold text-white">
            {initial}
          </div>
          <div>
            <p className="text-sm font-bold tracking-wide">{restaurantName || "Restaurant"}</p>
            <p className="text-[11px] text-[#8b93a7]">Restaurant OS</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto" aria-label="Owner sections">
          {NAV.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onTab(entry.id)}
              className={`rounded-xl px-3 py-2.5 text-left text-sm font-medium ${
                tab === entry.id ? "bg-[#7c5cfc] text-white shadow-sm" : "text-[#5d6578] hover:bg-[#f4f1ff]"
              }`}
            >
              <span className="mr-2 inline-block w-4 text-center opacity-80">{entry.icon}</span>
              {entry.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceef5] bg-white px-4 py-4 md:px-7">
          <div>
            <h1 className="text-[22px] font-semibold">{greetingForHour(hour)}</h1>
            <p className="text-sm text-[#8b93a7]">Here&apos;s what&apos;s happening at your restaurant today.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {onExport ? (
              <button
                type="button"
                onClick={onExport}
                className="rounded-full bg-[#7c5cfc] px-3 py-2 text-sm font-semibold text-white"
              >
                Export Report
              </button>
            ) : null}
            <span className="relative rounded-full border border-[#eceef5] px-3 py-2 text-sm text-[#5d6578]">
              Alerts
              {openTickets > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#f07178] px-1 text-[11px] font-bold text-white">
                  {openTickets}
                </span>
              ) : null}
            </span>
            <span className="rounded-full border border-[#eceef5] px-3 py-2 text-sm text-[#5d6578]">
              {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
            </span>
            <span className="rounded-full border border-[#eceef5] px-3 py-2 text-sm font-medium">{restaurantName}</span>
            <BackToWebsite className="rounded-full border border-[#eceef5] px-3 py-2 text-sm font-medium text-[#5d6578]" />
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#7c5cfc] text-sm font-bold text-white">
                {(staffName || "O").slice(0, 1)}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-semibold">{staffName || "Restaurant Owner"}</p>
                <button type="button" onClick={onLogout} className="text-xs text-[#8b93a7]">
                  Sign out
                </button>
              </div>
            </div>
          </div>
        </header>

        <div className="sticky top-0 z-20 flex gap-2 overflow-x-auto border-b border-[#eceef5] bg-white px-4 py-2 lg:hidden">
          {NAV.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onTab(entry.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${
                tab === entry.id ? "bg-[#7c5cfc] text-white" : "bg-[#f4f6fb] text-[#5d6578]"
              }`}
            >
              <span className="mr-2 inline-block w-4 text-center opacity-80">{entry.icon}</span>
              {entry.label}
            </button>
          ))}
        </div>

        <main className="min-w-0 flex-1 px-4 py-5 md:px-7">{children}</main>
      </div>
    </div>
  );
}
