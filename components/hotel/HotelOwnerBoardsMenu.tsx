"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { frontDeskHref, housekeepingHref, roomServiceHref } from "@/lib/paths";

export function HotelOwnerBoardsMenu({ slug }: { slug: string }) {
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

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className={`ho-hdr-btn ${open ? "is-active" : ""}`}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
        <span>Boards</span>
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 opacity-60" fill="currentColor" aria-hidden>
          <path d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" />
        </svg>
      </button>

      {open ? (
        <div role="menu" className="ho-boards-menu">
          <p className="ho-boards-label">Staff boards</p>
          <Link href={frontDeskHref(slug)} role="menuitem" onClick={() => setOpen(false)} className="ho-boards-item">
            <span className="font-semibold text-[#13162b]">Front desk</span>
            <span className="text-xs text-[#64748b]">Check-in, stays &amp; bills</span>
          </Link>
          <Link href={roomServiceHref(slug)} role="menuitem" onClick={() => setOpen(false)} className="ho-boards-item">
            <span className="font-semibold text-[#13162b]">Room service</span>
            <span className="text-xs text-[#64748b]">Live kitchen tickets</span>
          </Link>
          <Link href={housekeepingHref(slug)} role="menuitem" onClick={() => setOpen(false)} className="ho-boards-item">
            <span className="font-semibold text-[#13162b]">Housekeeping</span>
            <span className="text-xs text-[#64748b]">Cleaning &amp; room requests</span>
          </Link>
          <div className="my-1.5 border-t border-[#eef2f7]" />
          <Link href="/" role="menuitem" onClick={() => setOpen(false)} className="ho-boards-item">
            <span className="font-semibold text-[#4f46e5]">← Back to website</span>
          </Link>
        </div>
      ) : null}
    </div>
  );
}
