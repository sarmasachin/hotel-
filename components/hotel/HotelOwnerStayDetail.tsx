"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { FrontDeskCheckInForm, type CheckInGuestPayload } from "@/components/hotel/FrontDeskCheckInForm";
import { HotelFolioPanel } from "@/components/hotel/HotelFolioPanel";
import { HotelOwnerStayGuests } from "@/components/hotel/HotelOwnerStayGuests";
import { HotelOwnerStayOverview } from "@/components/hotel/HotelOwnerStayOverview";
import type { DeskRoomCard } from "@/components/hotel/FrontDeskRoomCard";
import type { StayGuestKind } from "@/lib/demo-hotel";
import { type HousekeepingStatus } from "@/lib/hotel-housekeeping";
import { frontDeskBillHref } from "@/lib/paths";
import { HousekeepingPill } from "@/components/hotel/HotelOwnerUi";

type StayTab = "stay" | "guests" | "bill" | "actions";

type StayAction =
  | "extend_stay"
  | "revoke_unlocks"
  | "check_out"
  | "check_in"
  | "update_guest"
  | "add_stay_guest"
  | "update_stay_guest"
  | "delete_stay_guest"
  | "set_housekeeping";

type ActionPayload = CheckInGuestPayload & {
  stayGuestId?: string;
  stayGuestName?: string;
  stayGuestAge?: number;
  stayGuestKind?: StayGuestKind;
  housekeeping?: HousekeepingStatus;
};

export function HotelOwnerStayDetail({
  slug,
  room,
  href,
  busy,
  formMode,
  onBack,
  onOpenForm,
  onCancelForm,
  onAction,
}: {
  slug: string;
  room: DeskRoomCard;
  href: string;
  busy: boolean;
  formMode: "check_in" | "update_guest" | null;
  onBack: () => void;
  onOpenForm: (mode: "check_in" | "update_guest") => void;
  onCancelForm: () => void;
  onAction: (action: StayAction, payload?: ActionPayload) => void;
}) {
  const [tab, setTab] = useState<StayTab>("stay");
  const [copied, setCopied] = useState(false);
  const [showFolio, setShowFolio] = useState(true);
  const vacant = room.stayPhase !== "active";
  const guests = room.stayGuests || [];
  const housekeeping = room.housekeeping || "ready";
  const party = room.guestCounts?.total ?? guests.length;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-[#e8ecf4] bg-white shadow-[0_14px_38px_rgba(19,22,43,0.06)]">
      <div className="bg-gradient-to-br from-[#13162b] via-[#1c2142] to-[#342370] p-6 text-white">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_270px] lg:items-start">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-8 items-center rounded-full border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white/90 transition hover:bg-white/20"
            >
              ← Back to stays
            </button>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <h2 className="text-2xl font-bold tracking-tight">{room.roomLabel}</h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${
                  vacant ? "bg-white/15 text-slate-200" : "bg-emerald-400/20 text-emerald-200"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${vacant ? "bg-slate-300" : "bg-emerald-300"}`} aria-hidden />
                {vacant ? "Vacant" : "Occupied"}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-300">{room.roomType || "Guest room"}</p>
          </div>

          <aside className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-xs">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-300">Stay summary</p>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-300">{vacant ? "Last checkout" : "Checkout"}</dt>
                <dd className="text-right font-bold tabular-nums text-white">{formatWhen(room.checkOutAt)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-300">Party</dt>
                <dd className="text-right font-bold tabular-nums text-white">{vacant ? "No guest" : `${party} ${party === 1 ? "guest" : "guests"}`}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-300">Housekeeping</dt>
                <dd><HousekeepingPill status={housekeeping} /></dd>
              </div>
            </dl>
          </aside>
        </div>
      </div>

      <div className="p-5 md:p-6">
        <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-[#e8ecf4] bg-[#f8fafc] p-1.5" role="tablist" aria-label="Stay sections">
          {(
            [
              ["stay", "Overview"],
              ["guests", `Guests${vacant ? "" : ` (${party})`}`],
              ["bill", "Bill & Extras"],
              ["actions", "Actions"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`h-9 shrink-0 rounded-xl px-4 text-xs font-bold transition ${
                tab === id
                  ? "bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] text-white shadow-[0_6px_14px_rgba(109,94,252,0.25)]"
                  : "text-[#475569] hover:bg-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {formMode ? (
          <div className="mt-5 rounded-2xl border border-[#e8ecf4] bg-[#fbfcfe] p-4">
            <p className="text-sm font-medium text-[#475569]">
              {formMode === "check_in"
                ? "Enter guest contact, email, and party ages to check this room in."
                : "Update the guest email or mobile used for check-in verification."}
            </p>
            <FrontDeskCheckInForm
              roomLabel={room.roomLabel}
              busy={busy}
              mode={formMode}
              onCancel={onCancelForm}
              onSubmit={(guest) => onAction(formMode, guest)}
            />
          </div>
        ) : null}

        {!formMode && tab === "stay" ? (
          <HotelOwnerStayOverview
            room={room}
            busy={busy}
            copied={copied}
            onCopy={() => void copyLink()}
            onCheckIn={() => onOpenForm("check_in")}
            onHousekeeping={(next) => onAction("set_housekeeping", emptyPayload(next))}
            onGoGuests={() => setTab("guests")}
            onGoBill={() => setTab("bill")}
            onGoActions={() => setTab("actions")}
          />
        ) : null}

        {!formMode && tab === "guests" ? (
          <div className="mt-5">
            {vacant ? (
              <p className="rounded-2xl border border-[#e8ecf4] bg-[#fbfcfe] px-4 py-6 text-center text-sm text-[#64748b]">
                Check in a guest before adding stay party members.
              </p>
            ) : (
              <HotelOwnerStayGuests
                guests={guests}
                busy={busy}
                onAdd={(guest) =>
                  onAction("add_stay_guest", {
                    ...emptyPayload(),
                    age: guest.age,
                    kind: guest.kind,
                    stayGuestName: guest.name,
                    stayGuestAge: guest.age,
                    stayGuestKind: guest.kind,
                  })
                }
                onUpdate={(guestId, guest) =>
                  onAction("update_stay_guest", {
                    ...emptyPayload(),
                    age: guest.age,
                    kind: guest.kind,
                    stayGuestId: guestId,
                    stayGuestName: guest.name,
                    stayGuestAge: guest.age,
                    stayGuestKind: guest.kind,
                  })
                }
                onDelete={(guestId) => onAction("delete_stay_guest", { ...emptyPayload(), stayGuestId: guestId })}
              />
            )}
          </div>
        ) : null}

        {!formMode && tab === "bill" ? (
          <div className="mt-5 space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <ActionRow
                title="Full guest bill page"
                detail="Open printable guest bill & share options in full view."
                action={
                  <Link
                    href={frontDeskBillHref(slug, room.roomToken)}
                    className="inline-flex h-9 items-center rounded-xl border border-[#dbe2ee] bg-white px-3.5 text-xs font-bold text-[#13162b] hover:bg-[#f4f6fb]"
                  >
                    Open page ↗
                  </Link>
                }
              />
              <ActionRow
                title={vacant ? "Last stay bill" : "Live stay bill"}
                detail={vacant ? "Review the last settled folio." : "Room, food orders, extras, GST & settle."}
                action={
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setShowFolio((value) => !value)}
                    className="inline-flex h-9 items-center rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-4 text-xs font-bold text-white shadow-[0_6px_14px_rgba(109,94,252,0.22)]"
                  >
                    {showFolio ? "Hide bill" : "Show bill"}
                  </button>
                }
              />
            </div>
            {!vacant ? (
              <ActionRow
                title="Guest contact details"
                detail="Update the email or mobile used for check-in verification and bill sharing."
                action={
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onOpenForm("update_guest")}
                    className="inline-flex h-9 items-center rounded-xl border border-[#dbe2ee] bg-white px-3.5 text-xs font-bold text-[#334155] hover:bg-[#f4f6fb]"
                  >
                    Update contact
                  </button>
                }
              />
            ) : null}
            {showFolio ? (
              <HotelFolioPanel slug={slug} roomToken={room.roomToken} roomLabel={room.roomLabel} busyParent={busy} onClose={() => setShowFolio(false)} />
            ) : null}
          </div>
        ) : null}

        {!formMode && tab === "actions" ? (
          <div className="mt-5 space-y-3">
            {vacant ? (
              <p className="rounded-2xl border border-[#e8ecf4] bg-[#fbfcfe] px-4 py-6 text-center text-sm text-[#64748b]">
                Stay actions appear once a guest is checked in.
              </p>
            ) : (
              <>
                <ActionRow
                  title="Extend stay"
                  detail="Add 1 extra night to the checkout date."
                  action={
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onAction("extend_stay")}
                      className="inline-flex h-9 items-center rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-4 text-xs font-bold text-white shadow-[0_6px_14px_rgba(109,94,252,0.22)] disabled:opacity-60"
                    >
                      {busy ? "Updating…" : "Extend +1 night"}
                    </button>
                  }
                />
                <ActionRow
                  title="Revoke unlocks"
                  detail="Guest phones lose access immediately and must verify check-in again."
                  action={
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onAction("revoke_unlocks")}
                      className="inline-flex h-9 items-center rounded-xl border border-amber-200 bg-amber-50 px-4 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                    >
                      Revoke unlocks
                    </button>
                  }
                />
                <ActionRow
                  title="Check out guest"
                  detail="End this stay and mark the room Dirty. Settle the stay bill first."
                  action={
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onAction("check_out")}
                      className="inline-flex h-9 items-center rounded-xl border border-red-200 bg-white px-4 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-60"
                    >
                      Check out
                    </button>
                  }
                />
              </>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function ActionRow({ title, detail, action }: { title: string; detail: string; action: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e8ecf4] bg-[#fbfcfe] px-4 py-4">
      <div className="min-w-0">
        <p className="text-sm font-bold text-[#13162b]">{title}</p>
        <p className="mt-0.5 text-xs text-[#64748b]">{detail}</p>
      </div>
      {action}
    </div>
  );
}

function emptyPayload(housekeeping?: HousekeepingStatus): ActionPayload {
  return { name: "", phone: "", email: "", nights: 1, age: 0, kind: "adult", party: [], housekeeping };
}

function formatWhen(iso: string) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(ms));
}
