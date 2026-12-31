"use client";

import type { HotelOwnerTab } from "@/components/hotel/HotelOwnerShell";

export type HotelOwnerAlert = {
  id: string;
  text: string;
  tab: "orders" | "stays" | "sheet" | "bills" | "requests";
};

export function HotelOwnerAlertsPanel({
  alerts,
  onClose,
  onGo,
}: {
  alerts: HotelOwnerAlert[];
  onClose: () => void;
  onGo: (tab: HotelOwnerTab) => void;
}) {
  return (
    <section className="ho-card mb-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Alerts</h2>
        <button type="button" onClick={onClose} className="text-sm font-semibold text-[#7c5cfc]">
          Close
        </button>
      </div>
      {alerts.length === 0 ? (
        <p className="mt-3 text-sm text-[#8b93a7]">No open orders, housekeeping, arrivals, departures, or bills need attention.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {alerts.map((alert) => (
            <li key={alert.id}>
              <button
                type="button"
                onClick={() => onGo(alert.tab)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#eceef5] px-3 py-3 text-left"
              >
                <span className="text-sm font-semibold">{alert.text}</span>
                <span className="text-sm font-semibold text-[#7c5cfc]">Open</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
