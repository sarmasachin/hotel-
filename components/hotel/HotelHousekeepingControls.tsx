"use client";

import {
  formatHousekeepingStatus,
  housekeepingStatuses,
  type HousekeepingStatus,
} from "@/lib/hotel-housekeeping";

export function HotelHousekeepingControls({
  status,
  busy,
  onChange,
}: {
  status: HousekeepingStatus;
  busy: boolean;
  onChange: (next: HousekeepingStatus) => void;
}) {
  return (
    <div className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-3 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Housekeeping · {formatHousekeepingStatus(status)}
        </p>
        <div className="flex flex-wrap gap-2">
          {housekeepingStatuses.map((value) => {
            const active = status === value;
            return (
              <button
                key={value}
                type="button"
                disabled={busy || active}
                onClick={() => onChange(value)}
                className={`h-9 rounded-full px-3 text-xs font-semibold disabled:opacity-60 ${
                  active
                    ? value === "ready"
                      ? "bg-emerald-700 text-white"
                      : value === "cleaning"
                        ? "bg-amber-600 text-white"
                        : "bg-red-700 text-white"
                    : "border border-neutral-300 bg-white text-neutral-800"
                }`}
              >
                {formatHousekeepingStatus(value)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
