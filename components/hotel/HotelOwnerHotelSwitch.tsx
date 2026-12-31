"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { hotelOwnerHref } from "@/lib/paths";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

type OwnerHotel = { slug: string; name: string; roomCount: number };

export function HotelOwnerHotelSwitch({
  slug,
  onAddHotel,
}: {
  slug: string;
  onAddHotel?: () => void;
}) {
  const router = useRouter();
  const [hotels, setHotels] = useState<OwnerHotel[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/hotel-owner/hotels", { cache: "no-store", credentials: "same-origin" });
      if (!res.ok) return;
      const data = await safeReadJson<{ hotels?: OwnerHotel[] }>(res);
      if (data?.ok && Array.isArray(data.hotels)) setHotels(data.hotels);
    } catch {
      // keep existing selector state if background refresh drops
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, slug]);

  async function switchHotel(next: string) {
    if (!next || next === slug || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/hotel-owner/hotels", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ action: "switch", slug: next }),
      });
      const data = await safeReadJson<{ slug?: string; hotels?: OwnerHotel[] }>(res);
      if (!res.ok || !data?.ok || !data.slug) {
        setError(responseError(res, data, "Couldn't switch hotels. Please try again."));
        return;
      }
      if (Array.isArray(data.hotels)) setHotels(data.hotels);
      setOpen(false);
      router.push(hotelOwnerHref(data.slug));
      router.refresh();
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  const current = hotels.find((hotel) => hotel.slug === slug);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((value) => {
            if (!value) void load();
            return !value;
          });
        }}
        className="ho-hdr-btn ho-hotel-switch-btn"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-[#6366f1]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-4h6v4" />
        </svg>
        <span className="max-w-[155px] truncate">{current?.name || "Switch hotel"}</span>
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0 opacity-60" fill="currentColor" aria-hidden>
          <path d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" />
        </svg>
      </button>

      {open ? (
        <div className="absolute right-0 z-40 mt-2 w-[min(92vw,290px)] rounded-2xl border border-[#e8ecf4] bg-white p-3 shadow-[0_18px_44px_rgba(19,22,43,0.14)]">
          <div className="flex items-center justify-between px-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6d5efc]">Your hotels</p>
            <span className="text-[11px] font-semibold text-[#94a3b8]">{hotels.length}</span>
          </div>
          <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">
            {hotels.map((hotel) => {
              const active = hotel.slug === slug;
              return (
                <button
                  key={hotel.slug}
                  type="button"
                  disabled={busy}
                  onClick={() => void switchHotel(hotel.slug)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                    active
                      ? "bg-[#6d5efc] font-semibold text-white shadow-[0_6px_14px_rgba(109,94,252,0.25)]"
                      : "text-[#13162b] hover:bg-[#f4f2ff]"
                  }`}
                >
                  <span className="truncate">{hotel.name}</span>
                  <span className={`ml-2 shrink-0 text-xs ${active ? "text-white/80" : "text-[#94a3b8]"}`}>
                    {hotel.roomCount} {hotel.roomCount === 1 ? "rm" : "rms"}
                  </span>
                </button>
              );
            })}
          </div>
          {error ? <p className="mt-2 px-1 text-xs font-medium text-red-600">{error}</p> : null}
          <div className="mt-2.5 border-t border-[#eef1f7] pt-2.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onAddHotel?.();
              }}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-3 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(109,94,252,0.24)] transition hover:opacity-95"
            >
              <span>+ Add new hotel</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
