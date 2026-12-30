"use client";

import {
  canCheckInWithHousekeeping,
  formatHousekeepingStatus,
  housekeepingStatuses,
  type HousekeepingStatus,
} from "@/lib/hotel-housekeeping";
import type { DeskRoomCard } from "@/components/hotel/FrontDeskRoomCard";

export function HotelOwnerStayOverview({
  room,
  busy,
  copied,
  onCopy,
  onCheckIn,
  onHousekeeping,
  onGoGuests,
  onGoBill,
  onGoActions,
}: {
  room: DeskRoomCard;
  busy: boolean;
  copied: boolean;
  onCopy: () => void;
  onCheckIn: () => void;
  onHousekeeping: (next: HousekeepingStatus) => void;
  onGoGuests: () => void;
  onGoBill: () => void;
  onGoActions: () => void;
}) {
  const vacant = room.stayPhase !== "active";
  const housekeeping = room.housekeeping || "ready";
  const checkInAllowed = canCheckInWithHousekeeping(housekeeping);
  const guests = room.stayGuests || [];
  const counts = room.guestCounts || {
    total: guests.length,
    adults: guests.filter((guest) => guest.kind === "adult").length,
    children: guests.filter((guest) => guest.kind === "child").length,
  };
  const next = nextStep(vacant, housekeeping, checkInAllowed);

  return (
    <div className="mt-5 space-y-4">
      <div className="flex flex-col gap-4 rounded-2xl border border-[#eceef5] bg-[#f4f6fb] px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8b93a7]">What to do now</p>
          <p className="mt-1 text-base font-semibold">{next.title}</p>
          <p className="mt-1 text-sm text-[#5d6578]">{next.detail}</p>
        </div>
        <div className="flex flex-wrap gap-2 lg:justify-end">
          {vacant ? (
            <button type="button" disabled={busy || !checkInAllowed} onClick={onCheckIn} className="ho-btn">
              Check in guest
            </button>
          ) : (
            <>
              <button type="button" onClick={onGoGuests} className="ho-btn">
                Manage guests
              </button>
              <button type="button" onClick={onGoBill} className="ho-btn-ghost">
                Open bill
              </button>
              <button type="button" onClick={onGoActions} className="ho-btn-ghost">
                Extend or check out
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Fact label="Guest" value={vacant ? "No guest checked in" : room.guestNameMasked} hint={vacant ? "" : "Name hidden for privacy"} />
        <Fact label="OTP email" value={vacant ? "Saved at check-in" : room.guestEmailMasked} hint={vacant ? "" : "Used for guest unlock"} />
        <Fact
          label="Party"
          value={vacant ? "—" : `${counts.total} ${counts.total === 1 ? "guest" : "guests"}`}
          hint={vacant ? "" : `${counts.adults} adult · ${counts.children} child`}
        />
        <Fact
          label={vacant ? "Last stay" : "Stay dates"}
          value={vacant ? formatWhen(room.checkOutAt) : formatWhen(room.checkInAt)}
          hint={vacant ? "Checked out" : `Out ${formatWhen(room.checkOutAt)}`}
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#eceef5] px-4 py-4">
          <p className="text-sm font-semibold">Housekeeping</p>
          <p className="mt-1 text-sm text-[#8b93a7]">Dirty, then Cleaning, then Ready. Next check-in needs Ready.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {housekeepingStatuses.map((value) => (
              <button
                key={value}
                type="button"
                disabled={busy || housekeeping === value}
                onClick={() => onHousekeeping(value)}
                className={`h-10 rounded-full px-4 text-sm font-semibold disabled:opacity-60 ${
                  housekeeping === value ? "bg-[#7c5cfc] text-white" : "border border-[#eceef5] text-[#5d6578]"
                }`}
              >
                {formatHousekeepingStatus(value)}
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-[#eceef5] px-4 py-4">
          <p className="text-sm font-semibold">Door QR link</p>
          <p className="mt-1 text-sm text-[#8b93a7]">Copy this link for the door sticker or WhatsApp.</p>
          <button type="button" onClick={onCopy} className="ho-btn-ghost mt-3">
            {copied ? "Link copied" : "Copy room QR link"}
          </button>
        </div>
      </div>
    </div>
  );
}

function nextStep(vacant: boolean, housekeeping: HousekeepingStatus, checkInAllowed: boolean) {
  if (vacant && !checkInAllowed) {
    return {
      title: "Make the room Ready before check-in",
      detail: `Housekeeping is ${formatHousekeepingStatus(housekeeping)}. Set Cleaning, then Ready.`,
    };
  }
  if (vacant) {
    return {
      title: "Check in the next guest",
      detail: "Room is vacant and Ready. Save contact, OTP email, and party ages.",
    };
  }
  if (housekeeping !== "ready") {
    return {
      title: "Guest is in the room",
      detail: `Housekeeping is ${formatHousekeepingStatus(housekeeping)}. Update guests, bill, or checkout from the buttons below.`,
    };
  }
  return {
    title: "Guest is in the room. No housekeeping pending.",
    detail: "Manage guests, review the bill, or extend and check out.",
  };
}

function Fact({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl bg-[#f4f6fb] px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8b93a7]">{label}</p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
      {hint ? <p className="mt-1 text-xs text-[#8b93a7]">{hint}</p> : null}
    </div>
  );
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
