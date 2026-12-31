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
import { HoPill, HousekeepingPill, stayTone } from "@/components/hotel/HotelOwnerUi";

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
  const [tab, setTab] = useState<StayTab>(room.stayPhase === "active" ? "stay" : "stay");
  const [copied, setCopied] = useState(false);
  const [showFolio, setShowFolio] = useState(false);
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
    <section className="ho-card p-5">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
        <div>
          <button type="button" onClick={onBack} className="text-sm font-semibold text-[#7c5cfc]">
            ← Back to stays
          </button>
          <h2 className="mt-2 text-[22px] font-semibold tracking-tight">{room.roomLabel}</h2>
          <p className="mt-1 text-sm text-[#8b93a7]">{room.roomType || "Room"}</p>
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Stay sections">
            {(
              [
                ["stay", "Stay"],
                ["guests", "Guests"],
                ["bill", "Bill"],
                ["actions", "Actions"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${
                  tab === id ? "bg-[#7c5cfc] text-white" : "bg-[#f4f6fb] text-[#5d6578]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <aside className="ho-soft px-4 py-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8b93a7]">Stay summary</p>
            <HoPill tone={stayTone(!vacant)}>{vacant ? "Vacant" : "Occupied"}</HoPill>
          </div>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex items-start justify-between gap-3">
              <dt className="text-[#8b93a7]">{vacant ? "Last checkout" : "Checkout"}</dt>
              <dd className="text-right font-semibold">{formatWhen(room.checkOutAt)}</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-[#8b93a7]">Party</dt>
              <dd className="text-right font-semibold">{vacant ? "No guest" : `${party} ${party === 1 ? "guest" : "guests"}`}</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-[#8b93a7]">Housekeeping</dt>
              <dd className="text-right">
                <HousekeepingPill status={housekeeping} />
              </dd>
            </div>
          </dl>
        </aside>
      </div>

      {formMode ? (
        <div className="mt-4">
          <p className="text-sm text-[#5d6578]">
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
            <p className="text-sm text-[#8b93a7]">Check in a guest before adding stay guests.</p>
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
          <p className="text-sm text-[#8b93a7]">Open the bill to review charges, extras, and settlement for this room.</p>
          <div className="grid gap-3">
            <ActionRow
              title="Guest bill page"
              detail="See guest details and the full room bill."
              action={
                <Link href={frontDeskBillHref(slug, room.roomToken)} className="ho-btn-ghost">
                  Open bill
                </Link>
              }
            />
            <ActionRow
              title={vacant ? "Last bill" : "Stay bill"}
              detail={vacant ? "Review the last folio for this room." : "Review charges and settle the current stay."}
              action={
                <button type="button" disabled={busy} onClick={() => setShowFolio((value) => !value)} className="ho-btn">
                  {showFolio ? "Hide bill" : "Show bill"}
                </button>
              }
            />
            {!vacant ? (
              <ActionRow
                title="Guest contact"
                detail="Update the email or mobile used for check-in verification."
                action={
                  <button type="button" disabled={busy} onClick={() => onOpenForm("update_guest")} className="ho-btn-ghost">
                    Update contact
                  </button>
                }
              />
            ) : null}
          </div>
          {showFolio ? (
            <HotelFolioPanel slug={slug} roomToken={room.roomToken} roomLabel={room.roomLabel} busyParent={busy} onClose={() => setShowFolio(false)} />
          ) : null}
        </div>
      ) : null}

      {!formMode && tab === "actions" ? (
        <div className="mt-5 space-y-3">
          {vacant ? (
            <p className="text-sm text-[#8b93a7]">Stay actions appear after a guest is checked in.</p>
          ) : (
            <>
              <ActionRow
                title="Extend stay"
                detail="Add 1 night to the checkout date."
                action={
                  <button type="button" disabled={busy} onClick={() => onAction("extend_stay")} className="ho-btn">
                    {busy ? "Updating…" : "Extend +1 night"}
                  </button>
                }
              />
              <ActionRow
                title="Check out"
                detail="End the stay and mark the room Dirty. Settle the stay bill before checkout."
                action={
                  <button type="button" disabled={busy} onClick={() => onAction("check_out")} className="ho-btn-ghost">
                    Check out
                  </button>
                }
              />
              <ActionRow
                title="Revoke unlocks"
                detail="Guest phones lose room access and must verify check-in again."
                action={
                  <button type="button" disabled={busy} onClick={() => onAction("revoke_unlocks")} className="ho-btn-ghost">
                    Revoke unlocks
                  </button>
                }
              />
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}

function ActionRow({ title, detail, action }: { title: string; detail: string; action: ReactNode }) {
  return (
    <div className="ho-stay-action flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#eceef5] px-4 py-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-1 text-sm text-[#8b93a7]">{detail}</p>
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
