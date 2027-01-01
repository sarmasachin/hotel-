"use client";

import { formatRupee } from "@/lib/format-rupee";
import type { ExecutiveTopGuest } from "@/lib/hotel-executive-types";
import { buildWhatsAppUrl } from "@/lib/hotel-whatsapp";
import { IconWhatsApp } from "@/components/hotel/HotelOwnerGuestIcons";
import { HoPill } from "@/components/hotel/HotelOwnerUi";

function initials(name: string) {
  const words = (name || "G").replace(/[^A-Za-z0-9\s]/g, " ").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0] || "GU").slice(0, 2).toUpperCase();
}

export function HotelOwnerVipGuestsCard({
  hotelName,
  guests,
  repeatPercent,
  onOpenGuests,
}: {
  hotelName: string;
  guests: ExecutiveTopGuest[];
  repeatPercent: number;
  onOpenGuests?: () => void;
}) {
  return (
    <section className="ho-dash-card flex h-full flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight text-[#13162b]">VIP &amp; repeat guests</h2>
            <p className="mt-0.5 text-xs text-[#8b93a7]">
              Highest lifetime spend · <span className="font-semibold text-emerald-700">{repeatPercent}% repeat rate</span>
            </p>
          </div>
          {onOpenGuests ? (
            <button type="button" onClick={onOpenGuests} className="text-xs font-bold text-[#6d5efc] hover:text-[#4f46e5]">
              Directory →
            </button>
          ) : null}
        </div>

        {guests.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#8b93a7]">
            VIP guest profiles populate automatically as stays settle.
          </p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {guests.slice(0, 4).map((guest) => (
              <li
                key={guest.key}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#eef1f8] bg-[#f9faff] px-3.5 py-2.5 transition hover:border-[#c7d2fe] hover:bg-white"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="ho-dash-avatar" aria-hidden>{initials(guest.name)}</span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-[#13162b]">{guest.name}</p>
                      {guest.repeat ? <HoPill tone="ok">Repeat</HoPill> : null}
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-[#64748b]">
                      {guest.totalStays} stay{guest.totalStays === 1 ? "" : "s"}
                      {guest.lastRoom ? ` · ${guest.lastRoom}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-sm font-bold tabular-nums text-[#13162b]">
                    {formatRupee(guest.totalSpent)}
                  </span>
                  {guest.phone ? (
                    <a
                      href={buildWhatsAppUrl(
                        guest.phone,
                        `Hello ${guest.name}, thank you for choosing ${hotelName}! We look forward to welcoming you again.`,
                      )}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`WhatsApp ${guest.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#bbf7d0] bg-[#f0fdf4] text-[#166534] transition hover:bg-[#dcfce7]"
                    >
                      <IconWhatsApp className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
