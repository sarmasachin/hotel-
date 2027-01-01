"use client";

import { useEffect, useState } from "react";
import type { HotelGuestProfile, HotelGuestTimelineItem } from "@/lib/hotel-guests";
import { buildWhatsAppUrl } from "@/lib/hotel-whatsapp";
import {
  formatGuestDate,
  formatGuestName,
  formatInr,
  GUEST_WA_TEMPLATES,
  guestAvatarGradient,
  guestInitials,
} from "@/components/hotel/hotel-guests-utils";
import {
  IconBed,
  IconCheck,
  IconClose,
  IconCopy,
  IconMail,
  IconPhone,
  IconWhatsApp,
} from "@/components/hotel/HotelOwnerGuestIcons";
import { HoPill } from "@/components/hotel/HotelOwnerUi";

function timelineBadge(kind: HotelGuestTimelineItem["kind"]) {
  if (kind === "active") return { label: "Staying now", tone: "ok" as const };
  if (kind === "upcoming") return { label: "Upcoming", tone: "info" as const };
  return { label: "Settled bill", tone: "neutral" as const };
}

function defaultTemplateId(guest: HotelGuestProfile) {
  if (guest.activeNow) return "welcome";
  if (guest.upcomingBookings > 0) return "reminder";
  if (guest.repeat) return "rebook";
  return "feedback";
}

export function HotelOwnerGuestDrawer({
  guest,
  hotelName,
  onClose,
  onCopy,
}: {
  guest: HotelGuestProfile;
  hotelName: string;
  onClose: () => void;
  onCopy: (value: string, label: string, id: string) => void;
}) {
  const initialTplId = defaultTemplateId(guest);
  const initialTpl = GUEST_WA_TEMPLATES.find((t) => t.id === initialTplId) || GUEST_WA_TEMPLATES[0];

  const [tplId, setTplId] = useState(initialTpl.id);
  const [message, setMessage] = useState(() => initialTpl.build(guest, hotelName));
  const [copiedId, setCopiedId] = useState("");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleTemplate = (id: string) => {
    setTplId(id);
    const tpl = GUEST_WA_TEMPLATES.find((t) => t.id === id);
    if (tpl) setMessage(tpl.build(guest, hotelName));
  };

  const handleCopyLocal = (value: string, label: string, id: string) => {
    onCopy(value, label, id);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? "" : prev)), 1500);
  };

  const displayName = formatGuestName(guest.name);
  const history = guest.history || [];
  const roomsVisited = guest.roomsVisited || (guest.lastRoom ? [guest.lastRoom] : []);
  const avgPerStay = guest.totalStays > 0 ? Math.round(guest.totalSpent / guest.totalStays) : 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`${displayName} guest profile`}>
      <div
        className="absolute inset-0 bg-[#0f172a]/50 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden
      />

      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-[-20px_0_60px_rgba(15,23,42,0.22)]">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#13162b] via-[#1c2142] to-[#342370] px-6 pb-6 pt-5 text-white">
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#7c5cfc]/35 blur-3xl" aria-hidden />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-lg font-bold text-white shadow-[0_10px_24px_rgba(0,0,0,0.28)] ${guestAvatarGradient(guest.key || guest.name)}`}
              >
                {guestInitials(guest.name)}
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#c7d2fe]">Guest Profile</p>
                <h3 className="mt-0.5 truncate text-xl font-bold tracking-tight">{displayName}</h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {guest.activeNow ? <HoPill tone="ok">Staying now</HoPill> : null}
                  {guest.upcomingBookings > 0 ? (
                    <HoPill tone="info">{guest.upcomingBookings} upcoming</HoPill>
                  ) : null}
                  {guest.segment === "vip" ? (
                    <HoPill tone="warn">VIP guest</HoPill>
                  ) : guest.repeat ? (
                    <HoPill tone="brand">Repeat guest</HoPill>
                  ) : null}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close guest profile"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
            >
              <IconClose className="h-4 w-4" />
            </button>
          </div>

          <div className="relative mt-5 grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-white/12 bg-white/8 px-3 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Stays</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums">{guest.totalStays}</p>
              <p className="text-[10.5px] text-slate-300/80">{guest.totalNights || 0} nights</p>
            </div>
            <div className="rounded-xl border border-white/12 bg-white/8 px-3 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Total spent</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums">{formatInr(guest.totalSpent)}</p>
              <p className="text-[10.5px] text-slate-300/80">Avg {formatInr(avgPerStay)}</p>
            </div>
            <div className="rounded-xl border border-white/12 bg-white/8 px-3 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Last room</p>
              <p className="mt-0.5 truncate text-sm font-bold">{guest.lastRoom || "—"}</p>
              <p className="text-[10.5px] text-slate-300/80">{guest.preferredSource || "Hotel OS"}</p>
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          <section>
            <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8b93a7]">Contact details</h4>
            <div className="mt-2.5 space-y-2">
              {guest.phone ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e8ecf4] bg-[#fbfcfe] px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5 text-sm font-semibold text-[#13162b]">
                    <IconPhone className="h-4 w-4 shrink-0 text-[#6d5efc]" />
                    <span className="truncate tabular-nums">{guest.phone}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyLocal(guest.phone, "Mobile copied", "drawer-phone")}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#e2e8f2] bg-white px-2.5 text-[11px] font-bold text-[#475569] hover:bg-[#f4f6fb]"
                    >
                      {copiedId === "drawer-phone" ? <IconCheck className="h-3.5 w-3.5 text-emerald-600" /> : <IconCopy className="h-3.5 w-3.5" />}
                      {copiedId === "drawer-phone" ? "Copied" : "Copy"}
                    </button>
                    <a
                      href={`tel:${guest.phone}`}
                      className="inline-flex h-8 items-center rounded-lg bg-[#13162b] px-3 text-[11px] font-bold text-white hover:bg-[#1e2444]"
                    >
                      Call
                    </a>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs font-medium text-amber-800">
                  No mobile number saved for this guest yet. Add it at check-in or in the booking sheet to enable Call &amp; WhatsApp.
                </div>
              )}

              {guest.email ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e8ecf4] bg-[#fbfcfe] px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5 text-sm font-semibold text-[#13162b]">
                    <IconMail className="h-4 w-4 shrink-0 text-[#6d5efc]" />
                    <span className="truncate">{guest.email}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyLocal(guest.email, "Email copied", "drawer-email")}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#e2e8f2] bg-white px-2.5 text-[11px] font-bold text-[#475569] hover:bg-[#f4f6fb]"
                    >
                      {copiedId === "drawer-email" ? <IconCheck className="h-3.5 w-3.5 text-emerald-600" /> : <IconCopy className="h-3.5 w-3.5" />}
                      {copiedId === "drawer-email" ? "Copied" : "Copy"}
                    </button>
                    <a
                      href={`mailto:${guest.email}`}
                      className="inline-flex h-8 items-center rounded-lg border border-[#e2e8f2] bg-white px-2.5 text-[11px] font-bold text-[#334155] hover:bg-[#f4f6fb]"
                    >
                      Email
                    </a>
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8b93a7]">
                WhatsApp quick message
              </h4>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {GUEST_WA_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleTemplate(tpl.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    tplId === tpl.id
                      ? "bg-[#166534] text-white"
                      : "border border-[#d9e7de] bg-[#f4fbf6] text-[#166534] hover:bg-[#e3f7ea]"
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              aria-label="WhatsApp message text"
              className="mt-2.5 w-full resize-none rounded-xl border border-[#e2e8f2] bg-[#fbfcfe] px-3.5 py-2.5 text-xs leading-relaxed text-[#1e293b] focus:border-[#6d5efc] focus:bg-white"
            />
            <div className="mt-2.5 flex flex-wrap gap-2">
              <a
                href={buildWhatsAppUrl(guest.phone, message)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#16a34a] px-4 text-xs font-bold text-white shadow-[0_6px_14px_rgba(22,163,74,0.24)] transition hover:bg-[#15803d]"
              >
                <IconWhatsApp className="h-3.5 w-3.5" />
                {guest.phone ? "Send on WhatsApp" : "Share via WhatsApp"}
              </a>
              <button
                type="button"
                onClick={() => handleCopyLocal(message, "Message copied", "drawer-msg")}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#e2e8f2] bg-white px-4 text-xs font-bold text-[#334155] hover:bg-[#f4f6fb]"
              >
                {copiedId === "drawer-msg" ? <IconCheck className="h-3.5 w-3.5 text-emerald-600" /> : <IconCopy className="h-3.5 w-3.5" />}
                {copiedId === "drawer-msg" ? "Copied" : "Copy message"}
              </button>
            </div>
          </section>

          {roomsVisited.length > 0 ? (
            <section>
              <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8b93a7]">Rooms stayed / booked</h4>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {roomsVisited.map((room) => (
                  <span
                    key={room}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#e8ecf4] bg-[#f8fafc] px-2.5 py-1 text-xs font-semibold text-[#334155]"
                  >
                    <IconBed className="h-3.5 w-3.5 text-[#6d5efc]" />
                    {room}
                  </span>
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8b93a7]">
                Stay &amp; booking history
              </h4>
              <span className="text-[11px] font-semibold tabular-nums text-[#94a3b8]">
                {history.length} {history.length === 1 ? "entry" : "entries"}
              </span>
            </div>

            {history.length === 0 ? (
              <div className="mt-2.5 rounded-xl border border-[#eceef5] bg-[#fbfcfe] p-4 text-center text-xs text-[#8b93a7]">
                Detailed stay records will appear here automatically.
              </div>
            ) : (
              <ul className="mt-2.5 space-y-2.5">
                {history.map((item) => {
                  const badge = timelineBadge(item.kind);
                  return (
                    <li key={item.id} className="rounded-xl border border-[#e8ecf4] bg-[#fbfcfe] p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-[#13162b]">{item.roomLabel}</p>
                            <HoPill tone={badge.tone}>{badge.label}</HoPill>
                          </div>
                          <p className="mt-1 text-xs font-medium text-[#64748b]">
                            {item.checkInAt && item.checkOutAt
                              ? `${formatGuestDate(item.checkInAt)} → ${formatGuestDate(item.checkOutAt)}`
                              : formatGuestDate(item.date)}
                            {item.nights > 0 ? ` · ${item.nights} night${item.nights === 1 ? "" : "s"}` : ""}
                          </p>
                        </div>
                        {item.amount > 0 ? (
                          <div className="text-right">
                            <p className="text-sm font-bold tabular-nums text-[#13162b]">{formatInr(item.amount)}</p>
                            <p className="text-[10.5px] font-semibold text-[#8b93a7]">
                              {item.kind === "upcoming" ? "Est. total" : item.paymentMethod || "Paid"}
                            </p>
                          </div>
                        ) : null}
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold text-[#5d6578]">
                        {item.billId ? <span className="rounded-md bg-white px-2 py-0.5 ring-1 ring-[#e8ecf4]">{item.billId}</span> : null}
                        {item.roomType ? <span className="rounded-md bg-white px-2 py-0.5 ring-1 ring-[#e8ecf4]">{item.roomType}</span> : null}
                        {item.mealPlan ? <span className="rounded-md bg-white px-2 py-0.5 ring-1 ring-[#e8ecf4]">{item.mealPlan}</span> : null}
                        {item.persons && item.persons > 0 ? (
                          <span className="rounded-md bg-white px-2 py-0.5 ring-1 ring-[#e8ecf4]">
                            {item.persons} {item.persons === 1 ? "guest" : "guests"}
                          </span>
                        ) : null}
                        {item.bookingSource ? (
                          <span className="rounded-md bg-white px-2 py-0.5 ring-1 ring-[#e8ecf4]">
                            {item.bookingSource}{item.agentName ? ` · ${item.agentName}` : ""}
                          </span>
                        ) : null}
                        {item.advance && item.advance > 0 ? (
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-700">
                            Advance {formatInr(item.advance)}
                          </span>
                        ) : null}
                        {item.discount && item.discount > 0 ? (
                          <span className="rounded-md bg-amber-50 px-2 py-0.5 text-amber-700">
                            Discount -{formatInr(item.discount)}
                          </span>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
