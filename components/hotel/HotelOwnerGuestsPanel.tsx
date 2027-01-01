"use client";

import { useCallback, useEffect, useState } from "react";
import type { HotelGuestProfile } from "@/lib/hotel-guests";
import { buildWhatsAppUrl } from "@/lib/hotel-whatsapp";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";
import { HoEmpty, HoNotice, HoPageHead, HoPill } from "@/components/hotel/HotelOwnerUi";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";

export function HotelOwnerGuestsPanel({ slug, hotelName }: { slug: string; hotelName: string }) {
  const [query, setQuery] = useState("");
  const [guests, setGuests] = useState<HotelGuestProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ slug });
      if (query.trim()) params.set("q", query.trim());
      const res = await fetch(`/api/hotel-owner/guests?${params.toString()}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ guests?: HotelGuestProfile[] }>(res);
      if (!res.ok || !data?.ok) {
        setError(responseError(res, data, "Couldn't load the guest directory right now."));
        return;
      }
      setGuests(data.guests || []);
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setLoading(false);
    }
  }, [slug, query]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [load]);

  const repeatCount = guests.filter((g) => g.repeat).length;
  const pager = usePagination(guests, 10, `${slug}:${query}`);

  return (
    <div className="space-y-4">
      <HoPageHead
        eyebrow="Guest CRM"
        title="Guest directory"
        detail="All guests from past bills, active stays, and upcoming bookings. Reach repeat guests in one tap."
        meta={`${guests.length} guest(s) · ${repeatCount} repeat`}
        actions={
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, mobile, email"
            className="h-10 min-w-[220px] rounded-xl border border-[#eceef5] bg-white px-3 text-sm"
          />
        }
      />

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}

      {!loading && guests.length === 0 ? (
        <HoEmpty title="No guests found" detail="Booked, checked-in, and settled guests will appear here automatically." />
      ) : (
        <ul className="space-y-3">
          {pager.paged.map((guest) => (
            <li key={guest.key} className="ho-card flex flex-wrap items-center justify-between gap-3 px-4 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{guest.name}</p>
                  {guest.repeat ? <HoPill tone="brand">Repeat guest</HoPill> : null}
                  {guest.activeNow ? <HoPill tone="ok">Staying now</HoPill> : null}
                  {guest.upcomingBookings > 0 ? <HoPill tone="info">{guest.upcomingBookings} upcoming</HoPill> : null}
                </div>
                <p className="mt-1 text-sm text-[#5d6578]">
                  {guest.phone || "No mobile"}
                  {guest.email ? ` · ${guest.email}` : ""}
                </p>
                <p className="mt-1 text-xs text-[#8b93a7]">
                  {guest.totalStays} stay(s) · Total spent {guest.totalSpentLabel} · Last room {guest.lastRoom}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {guest.phone ? (
                  <>
                    <a href={`tel:${guest.phone}`} className="ho-btn-ghost ho-btn-sm">
                      Call
                    </a>
                    <a
                      href={buildWhatsAppUrl(
                        guest.phone,
                        `Hello ${guest.name}, greetings from ${hotelName || "our hotel"}! Let us know if you'd like to book your next stay directly with us.`,
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="ho-btn-sm inline-flex items-center rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-3 font-semibold text-[#166534]"
                    >
                      WhatsApp
                    </a>
                  </>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {guests.length > 0 ? (
        <HoPagination
          page={pager.page}
          pageSize={pager.pageSize}
          total={pager.total}
          totalPages={pager.totalPages}
          pageSizeOptions={[10, 20, 50]}
          onPage={pager.setPage}
          onPageSize={pager.setPageSize}
          itemLabel="guests"
        />
      ) : null}
    </div>
  );
}
