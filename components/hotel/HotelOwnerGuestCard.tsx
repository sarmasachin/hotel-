"use client";

import type { HotelGuestProfile } from "@/lib/hotel-guests";
import { buildWhatsAppUrl } from "@/lib/hotel-whatsapp";
import {
  formatGuestDate,
  formatGuestName,
  formatInr,
  guestAvatarGradient,
  guestInitials,
  relativeGuestDate,
} from "@/components/hotel/hotel-guests-utils";
import {
  IconBed,
  IconCheck,
  IconChevronRight,
  IconCopy,
  IconMail,
  IconPhone,
  IconWhatsApp,
} from "@/components/hotel/HotelOwnerGuestIcons";
import { HoPill } from "@/components/hotel/HotelOwnerUi";

function GuestStatusBadges({ guest }: { guest: HotelGuestProfile }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {guest.activeNow ? <HoPill tone="ok">Staying now</HoPill> : null}
      {guest.upcomingBookings > 0 ? (
        <HoPill tone="info">{guest.upcomingBookings} upcoming</HoPill>
      ) : null}
      {guest.segment === "vip" ? (
        <HoPill tone="warn">VIP</HoPill>
      ) : guest.repeat ? (
        <HoPill tone="brand">Repeat guest</HoPill>
      ) : null}
    </div>
  );
}

function GuestAvatar({ guest, size = "md" }: { guest: HotelGuestProfile; size?: "sm" | "md" }) {
  const dim = size === "sm" ? "h-9 w-9 text-xs rounded-xl" : "h-12 w-12 text-sm rounded-2xl";
  return (
    <div className="relative shrink-0">
      <div
        className={`flex ${dim} items-center justify-center bg-gradient-to-br font-bold text-white shadow-[0_8px_18px_rgba(19,22,43,0.14)] ${guestAvatarGradient(guest.key || guest.name)}`}
      >
        {guestInitials(guest.name)}
      </div>
      {guest.activeNow ? (
        <span
          title="Currently staying"
          className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500"
        />
      ) : null}
    </div>
  );
}

function quickWaHref(guest: HotelGuestProfile, hotelName: string) {
  const display = formatGuestName(guest.name);
  const hotel = hotelName || "our hotel";
  const msg = guest.activeNow
    ? `Hello ${display}, we hope you are enjoying your stay in ${guest.lastRoom || "your room"} at ${hotel}! Message us anytime if you need anything.`
    : guest.upcomingBookings > 0
      ? `Hello ${display}, looking forward to hosting you soon at ${hotel}! Let us know your expected arrival time.`
      : `Hello ${display}, greetings from ${hotel}! Let us know if you'd like to book your next stay directly with us.`;
  return buildWhatsAppUrl(guest.phone, msg);
}

export function HotelOwnerGuestCard({
  guest,
  hotelName,
  copiedKey,
  onCopy,
  onSelect,
}: {
  guest: HotelGuestProfile;
  hotelName: string;
  copiedKey: string;
  onCopy: (value: string, label: string, id: string) => void;
  onSelect: (guest: HotelGuestProfile) => void;
}) {
  const displayName = formatGuestName(guest.name);
  const phoneCopyId = `${guest.key}:phone`;
  const emailCopyId = `${guest.key}:email`;

  return (
    <li className="group rounded-2xl border border-[#e8ecf4] bg-white p-4 shadow-[0_8px_24px_rgba(19,22,43,0.04)] transition duration-150 hover:border-[#c7bfff] hover:shadow-[0_14px_32px_rgba(109,94,252,0.1)] sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <button
            type="button"
            onClick={() => onSelect(guest)}
            className="shrink-0 focus:outline-none"
            aria-label={`View profile for ${displayName}`}
          >
            <GuestAvatar guest={guest} />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSelect(guest)}
                className="truncate text-left text-[15.5px] font-bold tracking-tight text-[#13162b] transition hover:text-[#6d5efc]"
              >
                {displayName}
              </button>
              <GuestStatusBadges guest={guest} />
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#5d6578]">
              {guest.phone ? (
                <button
                  type="button"
                  onClick={() => onCopy(guest.phone, "Mobile number copied", phoneCopyId)}
                  className="inline-flex items-center gap-1 rounded-md py-0.5 transition hover:text-[#13162b]"
                  title="Click to copy mobile number"
                >
                  <IconPhone className="h-3.5 w-3.5 text-[#8b93a7]" />
                  <span className="tabular-nums">{guest.phone}</span>
                  {copiedKey === phoneCopyId ? (
                    <IconCheck className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <IconCopy className="h-3 w-3 opacity-0 transition group-hover:opacity-70" />
                  )}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                  No mobile added
                </span>
              )}

              {guest.email ? (
                <button
                  type="button"
                  onClick={() => onCopy(guest.email, "Email copied", emailCopyId)}
                  className="inline-flex min-w-0 items-center gap-1 rounded-md py-0.5 transition hover:text-[#13162b]"
                  title="Click to copy email"
                >
                  <IconMail className="h-3.5 w-3.5 shrink-0 text-[#8b93a7]" />
                  <span className="truncate">{guest.email}</span>
                  {copiedKey === emailCopyId ? (
                    <IconCheck className="h-3 w-3 shrink-0 text-emerald-600" />
                  ) : (
                    <IconCopy className="h-3 w-3 shrink-0 opacity-0 transition group-hover:opacity-70" />
                  )}
                </button>
              ) : null}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11.5px] font-semibold text-[#64748b]">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#f4f6fb] px-2.5 py-1 text-[#334155]">
                <IconBed className="h-3.5 w-3.5 text-[#6d5efc]" />
                {guest.lastRoom || "Room —"}
              </span>
              <span className="rounded-lg bg-[#f4f6fb] px-2.5 py-1 tabular-nums">
                {guest.totalStays} {guest.totalStays === 1 ? "stay" : "stays"}
                {guest.totalNights > 0 ? ` · ${guest.totalNights}n` : ""}
              </span>
              <span className="rounded-lg bg-[#f4f6fb] px-2.5 py-1 tabular-nums text-[#13162b]">
                Spent {formatInr(guest.totalSpent)}
              </span>
              <span className="text-[#8b93a7]" title={formatGuestDate(guest.lastVisitAt)}>
                {relativeGuestDate(guest.lastVisitAt)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[#f0f2f8] pt-3 lg:shrink-0 lg:border-t-0 lg:pt-0">
          {guest.phone ? (
            <>
              <a
                href={`tel:${guest.phone}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e2e8f2] bg-white px-3.5 text-xs font-bold text-[#334155] transition hover:border-[#cbd5e1] hover:bg-[#f8fafc]"
              >
                <IconPhone className="h-3.5 w-3.5" />
                Call
              </a>
              <a
                href={quickWaHref(guest, hotelName)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-3.5 text-xs font-bold text-[#166534] transition hover:border-[#86efac] hover:bg-[#dcfce7]"
              >
                <IconWhatsApp className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => onSelect(guest)}
            className="inline-flex h-9 items-center gap-1 rounded-full border border-[#ddd6fe] bg-[#f6f4ff] px-3.5 text-xs font-bold text-[#4f46e5] transition hover:bg-[#6d5efc] hover:text-white"
          >
            Profile
            <IconChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </li>
  );
}

export function HotelOwnerGuestsTable({
  guests,
  hotelName,
  onSelect,
}: {
  guests: HotelGuestProfile[];
  hotelName: string;
  onSelect: (guest: HotelGuestProfile) => void;
}) {
  return (
    <div className="ho-card overflow-x-auto p-2 sm:p-3">
      <table className="ho-table min-w-[760px]">
        <thead>
          <tr>
            <th>Guest</th>
            <th>Contact</th>
            <th>Status</th>
            <th>Stays</th>
            <th>Total spent</th>
            <th>Last room</th>
            <th className="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {guests.map((guest) => {
            const displayName = formatGuestName(guest.name);
            return (
              <tr key={guest.key}>
                <td>
                  <button
                    type="button"
                    onClick={() => onSelect(guest)}
                    className="flex items-center gap-2.5 text-left"
                  >
                    <GuestAvatar guest={guest} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#13162b] hover:text-[#6d5efc]">{displayName}</p>
                      <p className="text-[11px] font-medium text-[#8b93a7]" title={formatGuestDate(guest.lastVisitAt)}>
                        {relativeGuestDate(guest.lastVisitAt)}
                      </p>
                    </div>
                  </button>
                </td>
                <td>
                  <p className="text-xs font-semibold tabular-nums text-[#334155]">
                    {guest.phone || <span className="text-amber-700">No mobile</span>}
                  </p>
                  {guest.email ? (
                    <p className="max-w-[200px] truncate text-[11px] text-[#8b93a7]">{guest.email}</p>
                  ) : null}
                </td>
                <td>
                  <GuestStatusBadges guest={guest} />
                </td>
                <td className="tabular-nums">
                  <span className="font-bold text-[#13162b]">{guest.totalStays}</span>
                  {guest.totalNights > 0 ? (
                    <span className="ml-1 text-xs text-[#8b93a7]">({guest.totalNights}n)</span>
                  ) : null}
                </td>
                <td className="font-bold tabular-nums text-[#13162b]">{formatInr(guest.totalSpent)}</td>
                <td className="text-xs font-semibold text-[#475569]">{guest.lastRoom || "—"}</td>
                <td>
                  <div className="flex items-center justify-end gap-1.5">
                    {guest.phone ? (
                      <>
                        <a
                          href={`tel:${guest.phone}`}
                          aria-label={`Call ${displayName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#e2e8f2] bg-white text-[#475569] transition hover:border-[#cbd5e1] hover:bg-[#f8fafc]"
                        >
                          <IconPhone className="h-3.5 w-3.5" />
                        </a>
                        <a
                          href={quickWaHref(guest, hotelName)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`WhatsApp ${displayName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#bbf7d0] bg-[#f0fdf4] text-[#166534] transition hover:bg-[#dcfce7]"
                        >
                          <IconWhatsApp className="h-3.5 w-3.5" />
                        </a>
                      </>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => onSelect(guest)}
                      className="inline-flex h-8 items-center rounded-full border border-[#ddd6fe] bg-[#f6f4ff] px-3 text-[11px] font-bold text-[#4f46e5] transition hover:bg-[#6d5efc] hover:text-white"
                    >
                      View
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
