"use client";

import { useState } from "react";
import type { OwnerHotelRow } from "@/components/hotel/HotelOwnerPropertiesGrid";

export type CreatedHotelStaff = { email: string; role: string };

function staffRoleLabel(role: string) {
  if (role === "kitchen") return "Room service";
  if (role === "housekeeping") return "Housekeeping";
  return "Front desk";
}

function CheckItem({ children }: { children: string }) {
  return (
    <li className="flex items-start gap-2.5 text-sm text-[#475569]">
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </span>
      <span>{children}</span>
    </li>
  );
}

export function HotelOwnerAddHotelPreview({
  name,
  slug,
  reception,
  phone,
  address,
}: {
  name: string;
  slug: string;
  reception: string;
  phone: string;
  address: string;
}) {
  const previewInitial = (name.trim() || "H").slice(0, 1).toUpperCase();
  const previewName = name.trim() || "Your New Hotel";
  const previewSlug = slug || "your-hotel-name";

  return (
    <aside className="space-y-5 lg:col-span-5">
      <div className="rounded-3xl border border-[#e8ecf4] bg-white p-6 shadow-[0_10px_30px_rgba(19,22,43,0.04)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#6d5efc]">Live preview</p>
        <div className="mt-4 rounded-2xl border border-[#e8ecf4] bg-gradient-to-br from-[#f8faff] to-[#f4f2ff] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#13162b] text-lg font-bold text-white shadow-sm">
              {previewInitial}
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-[#13162b]">{previewName}</p>
              <p className="truncate text-xs font-medium text-[#6d5efc]">qormenu.com/{previewSlug}/room</p>
            </div>
          </div>
          <div className="mt-4 space-y-1.5 border-t border-[#e2e8f0]/80 pt-3 text-xs text-[#475569]">
            <p><span className="font-semibold text-[#13162b]">Reception:</span> {reception.trim() || "Reception"}</p>
            <p><span className="font-semibold text-[#13162b]">Phone:</span> {phone.trim() || "Not added yet"}</p>
            <p className="truncate"><span className="font-semibold text-[#13162b]">Address:</span> {address.trim() || "Not added yet"}</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#475569] ring-1 ring-[#e2e8f0]">Check-in 2:00 PM</span>
            <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#475569] ring-1 ring-[#e2e8f0]">Check-out 11:00 AM</span>
            <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#475569] ring-1 ring-[#e2e8f0]">5% GST</span>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-[#e8ecf4] bg-white p-6 shadow-[0_10px_30px_rgba(19,22,43,0.04)]">
        <p className="text-sm font-bold text-[#13162b]">Included automatically</p>
        <ul className="mt-3.5 space-y-2.5">
          <CheckItem>Pre-loaded 9-category room-service menu ready to edit</CheckItem>
          <CheckItem>Separate Front desk, Room service &amp; Housekeeping logins</CheckItem>
          <CheckItem>Isolated bookings, guest CRM, GST bills &amp; door QR codes</CheckItem>
        </ul>
      </div>
    </aside>
  );
}

export function HotelOwnerCreatedHotelCard({
  hotel,
  staff,
  busy,
  onOpen,
  onAddAnother,
}: {
  hotel: OwnerHotelRow;
  staff: CreatedHotelStaff[];
  busy: boolean;
  onOpen: () => void;
  onAddAnother: () => void;
}) {
  const [copiedEmail, setCopiedEmail] = useState("");

  async function copyEmail(email: string) {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(email);
      window.setTimeout(() => setCopiedEmail(""), 1800);
    } catch {
      setCopiedEmail("");
    }
  }

  return (
    <section className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-[0_14px_40px_rgba(16,185,129,0.1)] md:p-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-[0_10px_24px_rgba(16,185,129,0.35)]">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-600">Hotel created</p>
            <h3 className="mt-0.5 text-xl font-bold text-[#13162b]">{hotel.name} is ready</h3>
            <p className="mt-1 text-sm text-[#64748b]">
              Save these staff login emails — you can set passwords anytime inside <span className="font-semibold text-[#13162b]">Control → Staff</span>.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onOpen}
            className="h-11 rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(109,94,252,0.3)] transition hover:opacity-95 disabled:opacity-60"
          >
            {busy ? "Opening…" : "Open hotel dashboard →"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onAddAnother}
            className="h-11 rounded-xl border border-[#e2e8f0] bg-white px-4 text-sm font-semibold text-[#475569] hover:bg-[#f8fafc]"
          >
            Add another
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {staff.map((entry) => (
          <div key={entry.email} className="rounded-2xl border border-[#e8ecf4] bg-[#f8fafc] p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6d5efc]">{staffRoleLabel(entry.role)}</p>
            <p className="mt-1 truncate text-sm font-semibold text-[#13162b]">{entry.email}</p>
            <button
              type="button"
              onClick={() => void copyEmail(entry.email)}
              className="mt-2 text-xs font-semibold text-[#4f46e5] hover:underline"
            >
              {copiedEmail === entry.email ? "Copied!" : "Copy email"}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
