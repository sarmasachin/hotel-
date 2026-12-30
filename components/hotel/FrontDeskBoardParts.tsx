"use client";

import Link from "next/link";
import type { HousekeepingStatus } from "@/lib/hotel-housekeeping";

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
