"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { HotelOwnerStaysBoard, type HotelOwnerStayRoom } from "@/components/hotel/HotelOwnerStaysBoard";
import { HoNotice } from "@/components/hotel/HotelOwnerUi";
import {
  formatHousekeepingStatus,
  type HousekeepingStatus,
} from "@/lib/hotel-housekeeping";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

type DeskRoom = HotelOwnerStayRoom;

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
    try {
      const res = await fetch(`/api/front-desk/rooms?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ hotel?: { rooms: DeskRoom[] } }>(res);
      if (!res.ok || !data?.ok || !data.hotel) {
        setError(responseError(res, data, "Couldn't load stays right now. Please refresh."));
        return;
      }
      setRooms(data.hotel.rooms);
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't load stays right now. Please check your connection."));
    }
  }, [slug]);

  useEffect(() => startClientPoll(load, 5000), [load]);

  async function runAction(room: DeskRoom, action: DeskAction, guest?: ActionPayload) {
    if (busyToken) return;
    if (action === "revoke_unlocks" || action === "check_out") {
      const msg =
        action === "check_out"
          ? `Check out ${room.roomLabel}? The stay bill must already be settled. Guest unlock ends and Wi‑Fi rotates.`
          : `Revoke unlocks for ${room.roomLabel}? Guest must verify check-in again.`;
      if (!window.confirm(msg)) return;
    }
    if (action === "delete_stay_guest" && !window.confirm("Delete this guest from the stay?")) return;
    setBusyToken(room.roomToken);
    setError("");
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
      const data = await safeReadJson<{
        room?: DeskRoom & { nights?: number; nightsAdded?: number };
        unlocksRevoked?: number;
      }>(response);
      if (!response.ok || !data?.ok || !data.room) {
        setError(responseError(response, data, "Couldn't update this stay. Please try again."));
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
          setNotice(`${data.room.roomLabel}: checked in. Guests and contact saved.`);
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
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyToken("");
    }
  }

  return (
    <div className="space-y-4">
      {error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {notice ? <HoNotice tone="ok">{notice}</HoNotice> : null}
      <HotelOwnerStaysBoard
        slug={slug}
        origin={origin}
        rooms={rooms}
        busyToken={busyToken}
        formFor={formFor}
        onOpenForm={(token, mode) => setFormFor({ token, mode })}
        onCancelForm={() => setFormFor(null)}
        onAction={(room, action, guest) => void runAction(room, action, guest)}
      />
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
