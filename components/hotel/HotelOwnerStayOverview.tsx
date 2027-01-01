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

  const bannerTone =
    vacant && !checkInAllowed
      ? "border-amber-200 bg-gradient-to-br from-amber-50/90 to-white"
      : "border-indigo-200/80 bg-gradient-to-br from-[#f6f4ff] to-white";

  return (
    <div className="mt-5 space-y-4">
      <div className={`flex flex-col gap-4 rounded-2xl border p-5 lg:flex-row lg:items-center lg:justify-between ${bannerTone}`}>
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#4f46e5]">Recommended next step</p>
          <p className="mt-1 text-base font-bold text-[#13162b]">{next.title}</p>
          <p className="mt-0.5 text-sm text-[#64748b]">{next.detail}</p>
        </div>
        <div className="flex flex-wrap gap-2 lg:justify-end">
          {vacant ? (
            <button
              type="button"
              disabled={busy || !checkInAllowed}
              onClick={onCheckIn}
              className="inline-flex h-10 items-center rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-5 text-xs font-bold text-white shadow-[0_8px_20px_rgba(109,94,252,0.26)] transition hover:opacity-95 disabled:opacity-50"
            >
              Check in guest
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onGoBill}
                className="inline-flex h-10 items-center rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-4 text-xs font-bold text-white shadow-[0_8px_20px_rgba(109,94,252,0.24)] transition hover:opacity-95"
              >
                Open bill
              </button>
              <button
                type="button"
                onClick={onGoGuests}
                className="inline-flex h-10 items-center rounded-xl border border-[#dbe2ee] bg-white px-4 text-xs font-bold text-[#1e293b] hover:bg-[#f4f6fb]"
              >
                Manage guests
              </button>
              <button
                type="button"
                onClick={onGoActions}
                className="inline-flex h-10 items-center rounded-xl border border-[#dbe2ee] bg-white px-4 text-xs font-bold text-[#475569] hover:bg-[#f4f6fb]"
              >
                Extend / Check out
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Fact label="Guest" value={vacant ? "No guest checked in" : room.guestNameMasked} hint={vacant ? "Room ready to assign" : "Name masked for privacy"} />
        <Fact label="Guest email" value={vacant ? "Saved at check-in" : room.guestEmailMasked} hint={vacant ? "Required at check-in" : "Used for QR verification"} />
        <Fact
          label="Party size"
          value={vacant ? "—" : `${counts.total} ${counts.total === 1 ? "guest" : "guests"}`}
          hint={vacant ? "Max 2 guests per room" : `${counts.adults} adult · ${counts.children} child`}
        />
        <Fact
          label={vacant ? "Last checkout" : "Stay window"}
          value={vacant ? formatWhen(room.checkOutAt) : formatWhen(room.checkInAt)}
          hint={vacant ? "Completed stay" : `Out: ${formatWhen(room.checkOutAt)}`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#e8ecf4] bg-[#fbfcfe] p-4">
          <p className="text-sm font-bold text-[#13162b]">Housekeeping status</p>
          <p className="mt-0.5 text-xs text-[#64748b]">Dirty → Cleaning → Ready. Check-in requires Ready status.</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {housekeepingStatuses.map((value) => {
              const active = housekeeping === value;
              const activeCls =
                value === "ready"
                  ? "bg-emerald-600 text-white shadow-[0_6px_14px_rgba(16,185,129,0.28)]"
                  : value === "cleaning"
                    ? "bg-amber-500 text-white shadow-[0_6px_14px_rgba(245,158,11,0.28)]"
                    : "bg-red-500 text-white shadow-[0_6px_14px_rgba(239,68,68,0.28)]";
              return (
                <button
                  key={value}
                  type="button"
                  disabled={busy || active}
                  onClick={() => onHousekeeping(value)}
                  className={`h-10 rounded-xl text-xs font-bold transition disabled:opacity-90 ${
                    active ? activeCls : "border border-[#dbe2ee] bg-white text-[#475569] hover:bg-[#f1f5f9]"
                  }`}
                >
                  {formatHousekeepingStatus(value)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#e8ecf4] bg-[#fbfcfe] p-4">
          <div>
            <p className="text-sm font-bold text-[#13162b]">Room door QR link</p>
            <p className="mt-0.5 text-xs text-[#64748b]">Copy this room’s private QR link for the door sticker or guest sharing.</p>
          </div>
          <div className="mt-3">
            <button
              type="button"
              onClick={onCopy}
              className="inline-flex h-10 items-center rounded-xl bg-[#13162b] px-4 text-xs font-bold text-white transition hover:bg-[#1f2544]"
            >
              {copied ? "Link copied!" : "Copy room QR link"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function nextStep(vacant: boolean, housekeeping: HousekeepingStatus, checkInAllowed: boolean) {
  if (vacant && !checkInAllowed) {
    return {
      title: "Mark room Ready before check-in",
      detail: `Housekeeping is currently ${formatHousekeepingStatus(housekeeping)}. Move it to Cleaning, then Ready.`,
    };
  }
  if (vacant) {
    return {
      title: "Ready for the next guest",
      detail: "Room is vacant and Ready. Save contact details and guest ages at check-in.",
    };
  }
  if (housekeeping !== "ready") {
    return {
      title: "Active stay in progress",
      detail: `Housekeeping is ${formatHousekeepingStatus(housekeeping)}. Open the bill or update stay details anytime.`,
    };
  }
  return {
    title: "Guest checked in · All clear",
    detail: "Review room-service charges, add extra items, manage guests, or extend the stay.",
  };
}

function Fact({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-[#e8ecf4] bg-white p-4 shadow-[0_4px_14px_rgba(19,22,43,0.03)]">
      <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#64748b]">{label}</p>
      <p className="mt-1.5 truncate text-sm font-bold text-[#13162b]">{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-[#8b93a7]">{hint}</p> : null}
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
