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
  const checkInAllowed = canCheckInWithHousekeeping(housekeeping);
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
    <li className="rounded-3xl border border-neutral-200 bg-white px-5 py-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xl font-semibold tracking-tight">{room.roomLabel}</p>
          {room.roomType ? (
            <p className="mt-1 text-xs font-medium uppercase tracking-wide text-neutral-500">
              {room.roomType}
            </p>
          ) : null}
          {vacant ? (
            <p className="mt-1 text-sm text-neutral-600">
              Vacant — {checkInAllowed ? "ready for check-in" : `housekeeping ${formatHousekeepingStatus(housekeeping).toLowerCase()}`}
            </p>
          ) : (
            <p className="mt-1 text-sm text-neutral-600">
              Guest {room.guestNameMasked} · OTP email {room.guestEmailMasked}
            </p>
          )}
          {!vacant && counts.total > 0 ? (
            <p className="mt-1 text-xs text-neutral-500">
              Party {counts.total} · {counts.adults} adult · {counts.children} child
            </p>
          ) : null}
          <p className="mt-1 text-xs text-neutral-500">
            {vacant
              ? `Last stay ended ${formatWhen(room.checkOutAt)}`
              : `In ${formatWhen(room.checkInAt)} · Out ${formatWhen(room.checkOutAt)}`}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className="inline-flex rounded-full border border-neutral-300 px-3 py-1 text-xs font-semibold">
            {phaseLabel(room.stayPhase)}
          </span>
          <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
              housekeeping === "ready"
                ? "bg-emerald-50 text-emerald-800"
                : housekeeping === "cleaning"
                  ? "bg-amber-50 text-amber-800"
                  : "bg-red-50 text-red-800"
            }`}
          >
            {formatHousekeepingStatus(housekeeping)}
          </span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void copyLink()}
          className="h-9 rounded-full border border-neutral-300 px-3 text-xs font-semibold"
        >
          {copied ? "Link copied" : "Copy room QR link"}
        </button>
        <span className="text-xs text-neutral-400">Door sticker / WhatsApp</span>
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
          <div className="mt-4 flex flex-wrap gap-2 border-t border-neutral-200 pt-4">
            <Link
              href={frontDeskBillHref(slug, room.roomToken)}
              className="inline-flex h-11 items-center rounded-full border border-neutral-300 px-4 text-sm font-semibold"
            >
              Guest details & bill
            </Link>
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowFolio((value) => !value)}
              className="h-11 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
            >
              {showFolio ? "Hide bill" : "Stay bill / folio"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onOpenForm("update_guest")}
              className="h-11 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
            >
              Update guest email / mobile
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction("extend_stay")}
              className="h-11 min-w-[9rem] rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy ? "Updating…" : "Extend +1 night"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction("check_out")}
              className="h-11 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
            >
              Check out
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction("revoke_unlocks")}
              className="h-11 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
            >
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
        <div className="mt-4 border-t border-neutral-200 pt-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !checkInAllowed}
              onClick={() => onOpenForm("check_in")}
              className="h-11 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-60"
            >
              Check in guest — contact, age & Adult/Child
            </button>
            <Link
              href={frontDeskBillHref(slug, room.roomToken)}
              className="inline-flex h-11 items-center rounded-full border border-neutral-300 px-4 text-sm font-semibold"
            >
              Guest details & bill
            </Link>
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowFolio((value) => !value)}
              className="h-11 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
            >
              {showFolio ? "Hide last bill" : "Last bill / folio"}
            </button>
          </div>
          <p className="mt-2 text-xs text-neutral-500">
            {checkInAllowed
              ? "OTP email + party ages (adult / child) saved on check-in. Settle bill before checkout when occupied."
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
  if (phase === "not_started") return "Not started";
  return "Checked out";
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
