"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { HotelOwnerStaysBoard, type HotelOwnerStayRoom } from "@/components/hotel/HotelOwnerStaysBoard";
import { HoConfirmModal } from "@/components/hotel/HoConfirmModal";
import { HoNotice } from "@/components/hotel/HotelOwnerUi";
import { formatHousekeepingStatus, type HousekeepingStatus } from "@/lib/hotel-housekeeping";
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

type PendingConfirm = {
  room: DeskRoom;
  action: "check_out" | "revoke_unlocks" | "delete_stay_guest";
  guest?: ActionPayload;
};

export function HotelOwnerStaysPanel({ slug, origin }: { slug: string; origin: string }) {
  const [rooms, setRooms] = useState<DeskRoom[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyToken, setBusyToken] = useState("");
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [formFor, setFormFor] = useState<{ token: string; mode: "check_in" | "update_guest" } | null>(null);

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

  function requestAction(room: DeskRoom, action: DeskAction, guest?: ActionPayload) {
    if (busyToken) return;
    if (action === "check_out" || action === "revoke_unlocks" || action === "delete_stay_guest") {
      setPendingConfirm({ room, action, guest });
      return;
    }
    void runAction(room, action, guest);
  }

  async function runAction(room: DeskRoom, action: DeskAction, guest?: ActionPayload) {
    if (busyToken) return;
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
        setPendingConfirm(null);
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
        setPendingConfirm(null);
        setError("");
        const label = data.room.roomLabel;
        if (action === "check_in") setNotice(`${label}: checked in. Guests and contact saved.`);
        else if (action === "update_guest") setNotice(`${label}: guest contact updated.`);
        else if (action === "check_out") setNotice(`${label}: checked out · housekeeping set to Dirty.`);
        else if (action === "extend_stay") setNotice(`${label}: extended +${data.room.nightsAdded || 1} night.`);
        else if (action === "add_stay_guest") setNotice(`${label}: guest added.`);
        else if (action === "update_stay_guest") setNotice(`${label}: guest updated.`);
        else if (action === "delete_stay_guest") setNotice(`${label}: guest removed.`);
        else if (action === "set_housekeeping") {
          setNotice(`${label}: housekeeping ${formatHousekeepingStatus(data.room.housekeeping)}.`);
        } else {
          setNotice(`${label}: unlocks revoked.`);
        }
      }
    } catch (err) {
      setPendingConfirm(null);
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
        onAction={requestAction}
      />
      <HoConfirmModal
        open={Boolean(pendingConfirm)}
        title={
          pendingConfirm?.action === "check_out"
            ? `Check out ${pendingConfirm.room.roomLabel}?`
            : pendingConfirm?.action === "revoke_unlocks"
              ? `Revoke unlocks for ${pendingConfirm.room.roomLabel}?`
              : "Remove guest from stay?"
        }
        detail={
          pendingConfirm?.action === "check_out"
            ? "The stay bill must already be settled. Guest access will end and room Wi‑Fi rotates automatically."
            : pendingConfirm?.action === "revoke_unlocks"
              ? "Active guest phone sessions lose access immediately and must verify check-in again."
              : "This guest will be removed from the active stay party list."
        }
        warning={pendingConfirm?.action === "check_out" ? "Room housekeeping will be marked Dirty after checkout." : undefined}
        confirmLabel={
          pendingConfirm?.action === "check_out"
            ? "Confirm check-out"
            : pendingConfirm?.action === "revoke_unlocks"
              ? "Revoke unlocks"
              : "Remove guest"
        }
        tone={pendingConfirm?.action === "revoke_unlocks" ? "warn" : "danger"}
        busy={Boolean(pendingConfirm && busyToken === pendingConfirm.room.roomToken)}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          if (!pendingConfirm) return;
          void runAction(pendingConfirm.room, pendingConfirm.action, pendingConfirm.guest);
        }}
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
