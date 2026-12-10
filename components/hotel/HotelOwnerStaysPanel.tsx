"use client";

import { useCallback, useEffect, useState } from "react";
import { FrontDeskRoomCard, type DeskRoomCard } from "@/components/hotel/FrontDeskRoomCard";
import {
  formatHousekeepingStatus,
  type HousekeepingStatus,
} from "@/lib/hotel-housekeeping";

type DeskRoom = DeskRoomCard & { room: string; stayId: string };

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

type ActionPayload = {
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

export function HotelOwnerStaysPanel({ slug, origin }: { slug: string; origin: string }) {
  const [rooms, setRooms] = useState<DeskRoom[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyToken, setBusyToken] = useState("");
  const [formFor, setFormFor] = useState<{ token: string; mode: "check_in" | "update_guest" } | null>(
    null,
  );

  const load = useCallback(async () => {
    const res = await fetch(`/api/front-desk/rooms?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      hotel?: { rooms: DeskRoom[] };
    };
    if (!res.ok || !data.ok || !data.hotel) {
      setError(data.error || "Could not load stays.");
      return;
    }
    setRooms(data.hotel.rooms);
    setError("");
  }, [slug]);

  useEffect(() => {
    void load();
    const tick = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(tick);
  }, [load]);

  async function runAction(room: DeskRoom, action: DeskAction, guest?: ActionPayload) {
    if (busyToken) return;
    if (action === "revoke_unlocks" || action === "check_out") {
      const msg =
        action === "check_out"
          ? `Check out ${room.roomLabel}? Settle Stay bill first if unpaid. Guest unlock ends and Wi‑Fi rotates.`
          : `Revoke unlocks for ${room.roomLabel}? Guest must OTP again.`;
      if (!window.confirm(msg)) return;
    }
    if (action === "delete_stay_guest" && !window.confirm("Delete this guest from the stay?")) return;
    setBusyToken(room.roomToken);
    setNotice("");
    try {
      const response = await fetch("/api/front-desk/actions", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({
          slug,
          token: room.roomToken,
          action,
          nights: guest?.nights ?? 1,
          guestName: guest?.name,
          guestPhone: guest?.phone,
          guestEmail: guest?.email,
          guestAge: guest?.age,
          guestKind: guest?.kind,
          party: guest?.party,
          stayGuestId: guest?.stayGuestId,
          stayGuestName: guest?.stayGuestName,
          stayGuestAge: guest?.stayGuestAge,
          stayGuestKind: guest?.stayGuestKind,
          housekeeping: guest?.housekeeping,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        room?: DeskRoom & { nights?: number; nightsAdded?: number };
        unlocksRevoked?: number;
      };
      if (!response.ok || !data.ok || !data.room) {
        setError(data.error || "Could not update stay.");
      } else {
        setRooms((current) =>
          current.map((entry) =>
            entry.roomToken === data.room!.roomToken
              ? {
                  ...entry,
                  ...data.room!,
                  housekeeping: data.room!.housekeeping || "ready",
                  guestNameMasked: data.room!.guestNameMasked || entry.guestNameMasked,
                  guestEmailMasked: data.room!.guestEmailMasked || entry.guestEmailMasked,
                  stayGuests: data.room!.stayGuests || [],
                }
              : entry,
          ),
        );
        setFormFor(null);
        setError("");
        if (action === "check_in") {
          setNotice(`${data.room.roomLabel}: checked in. Guests + OTP email saved.`);
        } else if (action === "update_guest") {
          setNotice(`${data.room.roomLabel}: guest contact updated.`);
        } else if (action === "check_out") {
          setNotice(`${data.room.roomLabel}: checked out · housekeeping Dirty.`);
        } else if (action === "extend_stay") {
          setNotice(`${data.room.roomLabel}: extended +${data.room.nightsAdded || 1} night.`);
        } else if (action === "add_stay_guest") {
          setNotice(`${data.room.roomLabel}: guest added.`);
        } else if (action === "update_stay_guest") {
          setNotice(`${data.room.roomLabel}: guest updated.`);
        } else if (action === "delete_stay_guest") {
          setNotice(`${data.room.roomLabel}: guest removed.`);
        } else if (action === "set_housekeeping") {
          setNotice(
            `${data.room.roomLabel}: housekeeping ${formatHousekeepingStatus(data.room.housekeeping)}.`,
          );
        } else {
          setNotice(`${data.room.roomLabel}: unlocks revoked.`);
        }
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusyToken("");
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <section className="ha-surface px-5 py-5 sm:px-6">
        <h2 className="ha-display text-2xl tracking-tight">Stays</h2>
        <p className="mt-1 text-sm text-[color:var(--ha-muted)]">
          Check-in, party ages, and housekeeping (Dirty → Cleaning → Ready). Check-out marks Dirty; Ready required before next check-in.
        </p>
      </section>
      {error ? (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : null}
      {notice ? (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {notice}
        </p>
      ) : null}
      <ul className="space-y-4">
        {rooms.map((room) => (
          <FrontDeskRoomCard
            key={room.roomToken}
            slug={slug}
            room={room}
            href={origin ? `${origin}${room.qrPath}` : room.qrPath}
            busy={busyToken === room.roomToken}
            formMode={formFor?.token === room.roomToken ? formFor.mode : null}
            onOpenForm={(mode) => setFormFor({ token: room.roomToken, mode })}
            onCancelForm={() => setFormFor(null)}
            onAction={(action, guest) => void runAction(room, action, guest)}
          />
        ))}
      </ul>
    </div>
  );
}

function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}
