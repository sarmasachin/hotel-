"use client";

import { useEffect, useRef, useState } from "react";
import type { HotelOwnerTab } from "@/components/hotel/HotelOwnerShell";

function smartInitials(label: string) {
  const cleaned = label
    .replace(/\b(the|owner|admin|hotel|resort)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = (cleaned || label.trim() || "HO").split(" ").filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return words[0].slice(0, 2).toUpperCase();
}

function cleanDisplayTitle(staffName: string, hotelName: string) {
  const stripped = staffName.replace(/\s+owner$/i, "").trim();
  return stripped || hotelName || "Hotel Owner";
}

export function HotelOwnerProfileMenu({
  staffName,
  hotelName,
  onGo,
  onLogout,
}: {
  staffName: string;
  hotelName: string;
  onGo: (tab: HotelOwnerTab) => void;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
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

  const title = cleanDisplayTitle(staffName, hotelName);
  const initials = smartInitials(title);

  return (
    <div ref={rootRef} className="ho-top-profile relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className={`group flex items-center gap-2.5 rounded-full border bg-white py-1 pl-1 pr-3 text-left shadow-[0_2px_10px_rgba(19,22,43,0.05)] transition ${
          open
            ? "border-[#c7d2fe] ring-4 ring-[#6d5efc]/12"
            : "border-[#e6ebf4] hover:border-[#cfd7e6] hover:bg-[#fbfcfe]"
        }`}
      >
        <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#13162b] via-[#342370] to-[#6d5efc] text-[11px] font-bold tracking-wide text-white shadow-[0_4px_12px_rgba(52,35,112,0.28)]">
          {initials}
          <span
            className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
            aria-hidden
          />
        </span>
        <span className="hidden min-w-0 leading-tight sm:block">
          <span className="block max-w-[128px] truncate text-[12px] font-bold text-[#13162b]">
            Hotel Owner
          </span>
          <span className="block max-w-[128px] truncate text-[10.5px] font-medium text-[#64748b]">
            {hotelName || title}
          </span>
        </span>
        <svg
          viewBox="0 0 20 20"
          className={`h-3.5 w-3.5 shrink-0 text-[#64748b] transition-transform ${open ? "rotate-180 text-[#4f46e5]" : ""}`}
          fill="currentColor"
          aria-hidden
        >
          <path d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" />
        </svg>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+10px)] z-50 w-64 overflow-hidden rounded-2xl border border-[#e2e8f2] bg-white shadow-[0_18px_46px_rgba(19,22,43,0.16)]"
        >
          <div className="bg-gradient-to-br from-[#13162b] via-[#1c2142] to-[#342370] px-4 py-3.5 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-bold text-white ring-1 ring-white/25">
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold leading-snug">{title}</p>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden />
                  Owner account
                </span>
              </div>
            </div>
          </div>

          <div className="p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onGo("control");
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#1e293b] transition hover:bg-[#f4f6fb]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#64748b]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
              </svg>
              Account &amp; settings
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onGo("qr");
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#1e293b] transition hover:bg-[#f4f6fb]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#64748b]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M20 20h-3v-2" />
              </svg>
              Room &amp; table QR codes
            </button>
            <div className="my-1 border-t border-[#eef2f7]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-red-600 transition hover:bg-red-50"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path d="m16 17 5-5-5-5" />
                <path d="M21 12H9" />
              </svg>
              Sign out
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
