"use client";

import Link from "next/link";
import { formatHousekeepingStatus, type HousekeepingStatus } from "@/lib/hotel-housekeeping";

export type StaffUser = {
  email: string;
  role: string;
  slug: string;
  name: string;
  venue?: string;
  hotelSlugs?: string[];
};

export type StayPhase = "not_started" | "active" | "checked_out";

export type DeskRoom = {
  room: string;
  roomLabel: string;
  roomType?: string;
  roomToken: string;
  stayId: string;
  checkInAt: string;
  checkOutAt: string;
  stayPhase: StayPhase;
  housekeeping?: HousekeepingStatus;
  guestNameMasked: string;
  guestEmailMasked: string;
  stayGuests?: { id: string; name: string; age: number; kind: "adult" | "child" }[];
  guestCounts?: { total: number; adults: number; children: number };
  qrPath: string;
};

export type DeskAction =
  | "extend_stay"
  | "revoke_unlocks"
  | "check_out"
  | "check_in"
  | "update_guest"
  | "add_stay_guest"
  | "update_stay_guest"
  | "delete_stay_guest"
  | "set_housekeeping";

export type ActionPayload = {
  name: string;
  phone: string;
  email: string;
  nights: number;
  age?: number;
  kind?: "adult" | "child";
  party?: { name: string; age: number; kind: "adult" | "child" }[];
  stayGuestId?: string;
  stayGuestName?: string;
  stayGuestAge?: number;
  stayGuestKind?: "adult" | "child";
  housekeeping?: HousekeepingStatus;
};

export type Filter = "today" | "all" | "active" | "ended" | "hk" | "requests";

export function Gate({ title, detail, href, action }: { title: string; detail: string; href: string; action: string }) {
  return (
    <div className="hotel-front-desk">
      <div className="fd-gate">
        <div className="fd-gate-card">
        <h1>{title}</h1>
        <p>{detail}</p>
          <Link href={href}>{action}</Link>
        </div>
      </div>
    </div>
  );
}

export function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}

export function mergeDeskRoom(
  entry: DeskRoom,
  updated: DeskRoom & { nightsAdded?: number; nights?: number },
): DeskRoom {
  if (entry.roomToken !== updated.roomToken) return entry;
  return {
    ...entry,
    room: updated.room || entry.room,
    roomLabel: updated.roomLabel || entry.roomLabel,
    roomType: updated.roomType || entry.roomType,
    checkInAt: updated.checkInAt,
    checkOutAt: updated.checkOutAt,
    stayPhase: updated.stayPhase,
    stayId: updated.stayId,
    housekeeping: updated.housekeeping || "ready",
    guestNameMasked: updated.guestNameMasked || entry.guestNameMasked,
    guestEmailMasked: updated.guestEmailMasked || entry.guestEmailMasked,
    stayGuests: updated.stayGuests || [],
    guestCounts: updated.guestCounts,
  };
}

export function deskActionNotice(
  action: DeskAction,
  room: DeskRoom & { nightsAdded?: number },
  unlocksRevoked = 0,
  fallbackParty = 1,
) {
  if (action === "extend_stay") return `${room.roomLabel}: stay extended by ${room.nightsAdded || 1} night.`;
  if (action === "check_out") return `${room.roomLabel}: checked out · housekeeping Dirty. ${unlocksRevoked} unlock(s) cleared.`;
  if (action === "check_in") {
    const party = room.guestCounts?.total || fallbackParty;
    return `${room.roomLabel}: checked in (${party} guest${party === 1 ? "" : "s"}). Guest contact saved.`;
  }
  if (action === "update_guest") return `${room.roomLabel}: guest contact updated. Verification uses the updated contact.`;
  if (action === "add_stay_guest") return `${room.roomLabel}: guest added.`;
  if (action === "update_stay_guest") return `${room.roomLabel}: guest updated.`;
  if (action === "delete_stay_guest") return `${room.roomLabel}: guest removed.`;
  if (action === "set_housekeeping") return `${room.roomLabel}: housekeeping ${formatHousekeepingStatus(room.housekeeping)}.`;
  return `${room.roomLabel}: ${unlocksRevoked} unlock(s) revoked. Guest must verify check-in again.`;
}

export function deskConfirmCopy(action: "revoke_unlocks" | "check_out" | "delete_stay_guest", roomLabel: string) {
  if (action === "check_out") {
    return {
      title: `Check out ${roomLabel}?`,
      detail: "The stay bill must already be settled. Guest unlock ends and Wi‑Fi rotates.",
      warning: "Housekeeping will be set to Dirty after checkout.",
      confirmLabel: "Confirm check-out",
      tone: "danger" as const,
    };
  }
  if (action === "revoke_unlocks") {
    return {
      title: `Revoke unlocks for ${roomLabel}?`,
      detail: "Guest must verify check-in again on the room QR.",
      warning: undefined,
      confirmLabel: "Revoke unlocks",
      tone: "warn" as const,
    };
  }
  return {
    title: "Delete this guest from the stay?",
    detail: "This removes the guest from the active stay party list.",
    warning: undefined,
    confirmLabel: "Delete guest",
    tone: "danger" as const,
  };
}
