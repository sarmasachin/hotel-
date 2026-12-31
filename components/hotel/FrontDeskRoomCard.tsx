"use client";

import { useState } from "react";
import {
  FrontDeskCheckInForm,
  type CheckInGuestPayload,
} from "@/components/hotel/FrontDeskCheckInForm";
import { FrontDeskStayGuests } from "@/components/hotel/FrontDeskStayGuests";
import Link from "next/link";
import { HotelFolioPanel } from "@/components/hotel/HotelFolioPanel";
import { HotelHousekeepingControls } from "@/components/hotel/HotelHousekeepingControls";
import type { StayGuest, StayGuestKind } from "@/lib/demo-hotel";
import {
  canCheckInWithHousekeeping,
  formatHousekeepingStatus,
  type HousekeepingStatus,
} from "@/lib/hotel-housekeeping";
import { frontDeskBillHref } from "@/lib/paths";

export type DeskRoomCard = {
  roomLabel: string;
  roomType?: string;
  roomToken: string;
  checkInAt: string;
  checkOutAt: string;
  stayPhase: "not_started" | "active" | "checked_out";
  housekeeping?: HousekeepingStatus;
  roomStatus?: string;
  guestNameMasked: string;
  guestEmailMasked: string;
  stayGuests?: StayGuest[];
  guestCounts?: { total: number; adults: number; children: number };
  qrPath: string;
};

type DeskAction =
  | "extend_stay"
  | "revoke_unlocks"
  | "check_out"
  | "check_in"
  | "update_guest"
  | "add_stay_guest"
  | "update_stay_guest"
  | "delete_stay_guest"
  | "set_housekeeping";

type Props = {
  slug: string;
  room: DeskRoomCard;
  href: string;
  busy: boolean;
  formMode: "check_in" | "update_guest" | null;
  onOpenForm: (mode: "check_in" | "update_guest") => void;
  onCancelForm: () => void;
  onAction: (
    action: DeskAction,
    payload?: CheckInGuestPayload & {
      stayGuestId?: string;
      stayGuestName?: string;
      stayGuestAge?: number;
      stayGuestKind?: StayGuestKind;
      housekeeping?: HousekeepingStatus;
    },
  ) => void;
};

export function FrontDeskRoomCard({
  slug,
  room,
  href,
  busy,
  formMode,
  onOpenForm,
  onCancelForm,
  onAction,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [showFolio, setShowFolio] = useState(false);
  const vacant = room.stayPhase !== "active";
  const housekeeping = room.housekeeping || "ready";
  const outOfOrder = room.roomStatus === "out_of_order";
  const checkInAllowed = canCheckInWithHousekeeping(housekeeping) && !outOfOrder;
  const guests = room.stayGuests || [];
  const counts = room.guestCounts || {
    total: guests.length,
    adults: guests.filter((guest) => guest.kind === "adult").length,
    children: guests.filter((guest) => guest.kind === "child").length,
  };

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
    <li className="fd-room">
      <div className="fd-room-top">
        <div>
          <h2>{room.roomLabel}</h2>
          {room.roomType ? <p className="fd-type">{room.roomType}</p> : null}
          {vacant ? (
            <p className="fd-copy">
              Vacant — {outOfOrder ? "out of order" : checkInAllowed ? "ready for check-in" : `housekeeping ${formatHousekeepingStatus(housekeeping).toLowerCase()}`}
            </p>
          ) : (
            <p className="fd-copy">
              Guest {room.guestNameMasked} · Email {room.guestEmailMasked}
            </p>
          )}
          {!vacant && counts.total > 0 ? (
            <p className="fd-meta">
              Party {counts.total} · {counts.adults} adult · {counts.children} child
            </p>
          ) : null}
          <p className="fd-meta">
            {vacant
              ? `Last stay ended ${formatWhen(room.checkOutAt)}`
              : `In ${formatWhen(room.checkInAt)} · Out ${formatWhen(room.checkOutAt)}`}
          </p>
        </div>
        <div className="fd-pills">
          <span className={`fd-pill ${room.stayPhase === "active" ? "fd-pill-active" : "fd-pill-ended"}`}>
            {phaseLabel(room.stayPhase)}
          </span>
          <span className={`fd-pill ${housekeeping === "ready" ? "fd-pill-ready" : housekeeping === "cleaning" ? "fd-pill-cleaning" : "fd-pill-dirty"}`}>
            {formatHousekeepingStatus(housekeeping)}
          </span>
          {outOfOrder ? <span className="fd-pill fd-pill-ooo">Out of order</span> : null}
        </div>
      </div>

      <div className="fd-row">
        <button type="button" onClick={() => void copyLink()} className="fd-btn-ghost fd-btn-sm">
          {copied ? "Link copied" : "Copy room QR link"}
        </button>
        <span className="fd-meta">Door sticker / WhatsApp</span>
      </div>

      <HotelHousekeepingControls
        status={housekeeping}
        busy={busy}
        onChange={(next) =>
          onAction("set_housekeeping", {
            name: "",
            phone: "",
            email: "",
            nights: 1,
            age: 0,
            kind: "adult",
            party: [],
            housekeeping: next,
          })
        }
      />

      {formMode ? (
        <FrontDeskCheckInForm
          roomLabel={room.roomLabel}
          busy={busy}
          mode={formMode}
          onCancel={onCancelForm}
          onSubmit={(guest) => onAction(formMode, guest)}
        />
      ) : room.stayPhase === "active" ? (
        <>
          <FrontDeskStayGuests
            guests={guests}
            busy={busy}
            onAdd={(guest) =>
              onAction("add_stay_guest", {
                name: "",
                phone: "",
                email: "",
                nights: 1,
                age: guest.age,
                kind: guest.kind,
                party: [],
                stayGuestName: guest.name,
                stayGuestAge: guest.age,
                stayGuestKind: guest.kind,
              })
            }
            onUpdate={(guestId, guest) =>
              onAction("update_stay_guest", {
                name: "",
                phone: "",
                email: "",
                nights: 1,
                age: guest.age,
                kind: guest.kind,
                party: [],
                stayGuestId: guestId,
                stayGuestName: guest.name,
                stayGuestAge: guest.age,
                stayGuestKind: guest.kind,
              })
            }
            onDelete={(guestId) =>
              onAction("delete_stay_guest", {
                name: "",
                phone: "",
                email: "",
                nights: 1,
                age: 0,
                kind: "adult",
                party: [],
                stayGuestId: guestId,
              })
            }
          />
          <div className="fd-actions">
            <Link href={frontDeskBillHref(slug, room.roomToken)} className="fd-btn-ghost">
              Guest details & bill
            </Link>
            <button type="button" disabled={busy} onClick={() => setShowFolio((value) => !value)} className="fd-btn-ghost">
              {showFolio ? "Hide bill" : "Stay bill / folio"}
            </button>
            <button type="button" disabled={busy} onClick={() => onOpenForm("update_guest")} className="fd-btn-ghost">
              Update guest email / mobile
            </button>
            <button type="button" disabled={busy} onClick={() => onAction("extend_stay")} className="fd-btn">
              {busy ? "Updating…" : "Extend +1 night"}
            </button>
            <button type="button" disabled={busy} onClick={() => onAction("check_out")} className="fd-btn-ghost">
              Check out
            </button>
            <button type="button" disabled={busy} onClick={() => onAction("revoke_unlocks")} className="fd-btn-danger">
              Revoke unlocks
            </button>
          </div>
          {showFolio ? (
            <HotelFolioPanel
              slug={slug}
              roomToken={room.roomToken}
              roomLabel={room.roomLabel}
              busyParent={busy}
              onClose={() => setShowFolio(false)}
            />
          ) : null}
        </>
      ) : (
        <div className="fd-block">
          <div className="fd-actions">
            <button type="button" disabled={busy || !checkInAllowed} onClick={() => onOpenForm("check_in")} className="fd-btn">
              Check in guest
            </button>
            <Link href={frontDeskBillHref(slug, room.roomToken)} className="fd-btn-ghost">
              Guest details & bill
            </Link>
            <button type="button" disabled={busy} onClick={() => setShowFolio((value) => !value)} className="fd-btn-ghost">
              {showFolio ? "Hide last bill" : "Last bill / folio"}
            </button>
          </div>
          <p className="fd-hint">
            {outOfOrder
              ? "This room is out of order. Mark it available on Rooms before check-in."
              : checkInAllowed
              ? "Guest contact + party ages (adult / child) saved on check-in. Settle the stay bill before checkout."
              : `Mark housekeeping Ready before check-in (now ${formatHousekeepingStatus(housekeeping)}).`}
          </p>
          {showFolio ? (
            <HotelFolioPanel
              slug={slug}
              roomToken={room.roomToken}
              roomLabel={room.roomLabel}
              busyParent={busy}
              onClose={() => setShowFolio(false)}
            />
          ) : null}
        </div>
      )}
    </li>
  );
}

function phaseLabel(phase: DeskRoomCard["stayPhase"]) {
  if (phase === "active") return "Active";
  return "Vacant";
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
