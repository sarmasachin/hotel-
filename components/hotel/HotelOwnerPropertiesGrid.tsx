"use client";

import { useEffect, useState } from "react";
import { HotelOwnerEditHotelModal } from "@/components/hotel/HotelOwnerEditHotelModal";

export type OwnerHotelRow = {
  slug: string;
  name: string;
  reception?: string;
  phone?: string;
  address?: string;
  roomCount: number;
};

export function HotelOwnerPropertiesGrid({
  hotels,
  activeSlug,
  homeSlug,
  busy,
  error,
  onSwitch,
  onUpdate,
  onDelete,
}: {
  hotels: OwnerHotelRow[];
  activeSlug: string;
  homeSlug: string;
  busy: boolean;
  error?: string;
  onSwitch: (slug: string) => void;
  onUpdate: (payload: {
    slug: string;
    name: string;
    reception: string;
    phone: string;
    address: string;
  }) => Promise<string | null>;
  onDelete: (hotel: OwnerHotelRow) => void;
}) {
  const [confirmTarget, setConfirmTarget] = useState<OwnerHotelRow | null>(null);
  const [editTarget, setEditTarget] = useState<OwnerHotelRow | null>(null);

  useEffect(() => {
    if (!confirmTarget || busy) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setConfirmTarget(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmTarget, busy]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#6d5efc]">
            Your properties
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-[#13162b]">
            Connected hotels
          </h2>
          <p className="mt-0.5 text-sm text-[#64748b]">
            Switch workspaces anytime — every hotel keeps its own rooms, menu, staff, and GST bills.
          </p>
        </div>
        <span className="inline-flex items-center rounded-full border border-[#e2e8f0] bg-white px-3 py-1 text-xs font-semibold text-[#475569]">
          {hotels.length} {hotels.length === 1 ? "property" : "properties"}
        </span>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      ) : null}

      {hotels.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#cbd5e1] bg-white p-8 text-center text-sm text-[#64748b]">
          Loading your properties…
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {hotels.map((hotel) => {
            const isActive = hotel.slug === activeSlug;
            const isHome = hotel.slug === homeSlug;
            const initial = (hotel.name || "H").slice(0, 1).toUpperCase();
            return (
              <article
                key={hotel.slug}
                className={`group flex flex-col rounded-2xl border bg-white p-5 transition ${
                  isActive
                    ? "border-[#6d5efc]/50 shadow-[0_14px_34px_rgba(109,94,252,0.12)] ring-1 ring-[#6d5efc]/20"
                    : "border-[#e8ecf4] shadow-[0_6px_20px_rgba(19,22,43,0.04)] hover:-translate-y-0.5 hover:border-[#cfd6e6] hover:shadow-[0_14px_28px_rgba(19,22,43,0.08)]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold ${
                        isActive
                          ? "bg-gradient-to-br from-[#6d5efc] to-[#4f46e5] text-white shadow-[0_8px_18px_rgba(109,94,252,0.28)]"
                          : "bg-[#f1f5f9] text-[#13162b]"
                      }`}
                    >
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-[15px] font-bold text-[#13162b]">{hotel.name}</h3>
                      <p className="truncate text-xs font-medium text-[#64748b]">/{hotel.slug}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {isActive ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Active
                      </span>
                    ) : null}
                    {isHome ? (
                      <span className="inline-flex items-center rounded-full bg-[#f4f2ff] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6d5efc]">
                        Primary
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#f8fafc] px-3 py-2 text-xs text-[#475569]">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-[#6d5efc]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M3 18V7M3 12h18v6M3 18h18M7 12V9.5A1.5 1.5 0 0 1 8.5 8H12" />
                  </svg>
                  <span className="font-semibold text-[#13162b]">
                    {hotel.roomCount} {hotel.roomCount === 1 ? "room" : "rooms"}
                  </span>
                  <span className="text-[#94a3b8]">·</span>
                  <span className="truncate">Door QR ready</span>
                </div>

                <div className="mt-4 flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy || isActive}
                    onClick={() => onSwitch(hotel.slug)}
                    className={`flex h-10 flex-1 items-center justify-center rounded-xl px-3 text-sm font-semibold transition ${
                      isActive
                        ? "cursor-default bg-[#f1f5f9] text-[#64748b]"
                        : "bg-[#13162b] text-white hover:bg-[#1e2444] disabled:opacity-60"
                    }`}
                  >
                    {isActive ? "Currently open" : "Open hotel"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setEditTarget(hotel)}
                    aria-label={`Edit ${hotel.name}`}
                    className="flex h-10 items-center justify-center rounded-xl border border-[#dbe2ee] bg-white px-3 text-xs font-semibold text-[#334155] transition hover:border-[#6d5efc]/50 hover:bg-[#f6f4ff] hover:text-[#4f46e5] disabled:opacity-60"
                  >
                    Edit
                  </button>
                  {!isHome ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmTarget(hotel)}
                      aria-label={`Delete ${hotel.name}`}
                      className="flex h-10 items-center justify-center rounded-xl border border-red-200 bg-white px-3 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                    >
                      Delete
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editTarget ? (
        <HotelOwnerEditHotelModal
          hotel={editTarget}
          busy={busy}
          onClose={() => setEditTarget(null)}
          onSave={async (payload) => {
            const err = await onUpdate(payload);
            if (!err) setEditTarget(null);
            return err;
          }}
        />
      ) : null}

      {confirmTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#13162b]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-hotel-title"
          onClick={(event) => {
            if (!busy && event.target === event.currentTarget) setConfirmTarget(null);
          }}
        >
          <div className="w-full max-w-md rounded-3xl border border-[#e8ecf4] bg-white p-6 shadow-[0_24px_60px_rgba(19,22,43,0.28)]">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
              </svg>
            </div>
            <h3 id="delete-hotel-title" className="mt-4 text-lg font-bold text-[#13162b]">
              Delete {confirmTarget.name}?
            </h3>
            <p className="mt-2 text-sm leading-6 text-[#64748b]">
              This will permanently remove all rooms, bookings, guest requests, feedback, and staff
              logins for <span className="font-semibold text-[#13162b]">/{confirmTarget.slug}</span>.
              This cannot be undone.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmTarget(null)}
                className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-4 text-sm font-semibold text-[#475569] hover:bg-[#f8fafc]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const target = confirmTarget;
                  setConfirmTarget(null);
                  onDelete(target);
                }}
                className="h-10 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {busy ? "Deleting…" : "Delete hotel"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
