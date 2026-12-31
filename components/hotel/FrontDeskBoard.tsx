"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FrontDeskChrome } from "@/components/hotel/FrontDeskChrome";
import { FrontDeskRoomCard } from "@/components/hotel/FrontDeskRoomCard";
import { FrontDeskToday, type FrontDeskTodayPayload } from "@/components/hotel/FrontDeskToday";
import { HotelRoomRequestsPanel } from "@/components/hotel/HotelRoomRequestsPanel";
import { formatHousekeepingStatus } from "@/lib/hotel-housekeeping";
import { loginHref } from "@/lib/paths";
import {
  Gate,
  readBrowserCookie,
  type ActionPayload,
  type DeskAction,
  type DeskRoom,
  type Filter,
  type StaffUser,
} from "@/components/hotel/FrontDeskBoardParts";
import type { FrontDeskStatsData } from "@/lib/front-desk-stats-types";
import { startClientPoll } from "@/lib/client-poll";
import { staffSessionCanOpenHotel } from "@/lib/hotel-staff-client";
import { useBrowserOrigin } from "@/lib/use-guest-session";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

export function FrontDeskBoard({ slug }: { slug: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [hotelName, setHotelName] = useState("");
  const [rooms, setRooms] = useState<DeskRoom[]>([]);
  const [desk, setDesk] = useState<FrontDeskTodayPayload | null>(null);
  const [stats, setStats] = useState<FrontDeskStatsData | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [busyToken, setBusyToken] = useState("");
  const [notice, setNotice] = useState("");
  const origin = useBrowserOrigin();
  const loadGen = useRef(0);
  const loading = useRef(false);
  const [formFor, setFormFor] = useState<{
    token: string;
    mode: "check_in" | "update_guest";
  } | null>(null);

  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    const gen = ++loadGen.current;
    const current = () => gen === loadGen.current;
    try {
      let sessionRes = await fetch("/api/staff/session", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (sessionRes.status === 401) {
        await new Promise((resolve) => window.setTimeout(resolve, 300));
        if (!current()) return;
        sessionRes = await fetch("/api/staff/session", {
          cache: "no-store",
          credentials: "same-origin",
        });
      }
      if (!current()) return;
      if (!sessionRes.ok) {
        setStaff(null);
        setReady(true);
        return;
      }
      const sessionData = (await sessionRes.json()) as { user?: StaffUser };
      if (!current()) return;
      if (!sessionData.user || !staffSessionCanOpenHotel(sessionData.user, slug)) {
        setStaff(null);
        setReady(true);
        return;
      }
      setStaff(sessionData.user);
      if (sessionData.user.venue === "restaurant" && sessionData.user.role === "reception") {
        router.replace(`/reception?slug=${encodeURIComponent(slug)}`);
        return;
      }
      if (sessionData.user.venue !== "hotel" || (sessionData.user.role !== "reception" && sessionData.user.role !== "owner")) {
        setReady(true);
        return;
      }

      let roomsRes = await fetch(`/api/front-desk/rooms?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (roomsRes.status === 401) {
        await new Promise((resolve) => window.setTimeout(resolve, 300));
        if (!current()) return;
        roomsRes = await fetch(`/api/front-desk/rooms?slug=${encodeURIComponent(slug)}`, {
          cache: "no-store",
          credentials: "same-origin",
        });
      }
      if (!current()) return;
      if (roomsRes.status === 401 || roomsRes.status === 403) {
        setError("Front desk access required.");
        setReady(true);
        return;
      }
      const roomsData = (await roomsRes.json()) as {
        ok?: boolean;
        error?: string;
        hotel?: { name: string; rooms: DeskRoom[] };
      };
      if (!current()) return;
      if (!roomsRes.ok || !roomsData.ok || !roomsData.hotel) {
        setError(roomsData.error || "Could not load front desk rooms.");
        setReady(true);
        return;
      }
      setHotelName(roomsData.hotel.name);
      setRooms(roomsData.hotel.rooms);
      let deskRes = await fetch(`/api/front-desk/desk?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (deskRes.status === 401) {
        await new Promise((resolve) => window.setTimeout(resolve, 300));
        if (!current()) return;
        deskRes = await fetch(`/api/front-desk/desk?slug=${encodeURIComponent(slug)}`, {
          cache: "no-store",
          credentials: "same-origin",
        });
      }
      if (!current()) return;
      if (deskRes.ok) {
        const deskData = (await deskRes.json()) as FrontDeskTodayPayload & { ok?: boolean };
        if (deskData.ok) {
          setDesk({
            today: deskData.today,
            arrivals: deskData.arrivals || [],
            departures: deskData.departures || [],
          });
          setStats(deskData.stats || null);
        }
      }
      setReady(true);
    } finally {
      loading.current = false;
    }
  }, [router, slug]);

  useEffect(() => startClientPoll(load, 4000), [load]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rooms.filter((room) => {
      if (filter === "active" && room.stayPhase !== "active") return false;
      if (filter === "ended" && room.stayPhase === "active") return false;
      if (filter === "hk" && (room.housekeeping || "ready") === "ready") return false;
      if (!needle) return true;
      return `${room.roomLabel} ${room.roomType || ""} ${room.room}`.toLowerCase().includes(needle);
    });
  }, [rooms, filter, query]);

  const counts = useMemo(
    () => ({
      all: rooms.length,
      active: rooms.filter((room) => room.stayPhase === "active").length,
      ended: rooms.filter((room) => room.stayPhase !== "active").length,
      hk: rooms.filter((room) => (room.housekeeping || "ready") !== "ready").length,
      today: (desk?.arrivals.length || 0) + (desk?.departures.length || 0),
      requests: 0,
    }),
    [rooms, desk],
  );

  async function runAction(room: DeskRoom, action: DeskAction, guest?: ActionPayload) {
    if (busyToken) return;
    if (action === "revoke_unlocks") {
      const ok = window.confirm(
        `Revoke unlocks for ${room.roomLabel}? Guest must verify check-in again on the room QR.`,
      );
      if (!ok) return;
    }
    if (action === "check_out") {
      const ok = window.confirm(
        `Check out ${room.roomLabel}? The stay bill must already be settled. Guest unlock ends and Wi‑Fi rotates.`,
      );
      if (!ok) return;
    }
    if (action === "delete_stay_guest") {
      if (!window.confirm("Delete this guest from the stay?")) return;
    }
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
        unlocksRevoked?: number;
        room?: DeskRoom & { nightsAdded?: number; nights?: number };
      }>(response);
      if (!response.ok || !data?.ok || !data.room) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't update room."));
      } else {
        setRooms((current) =>
          current.map((entry) =>
            entry.roomToken === data.room!.roomToken
              ? {
                  ...entry,
                  room: data.room!.room || entry.room,
                  roomLabel: data.room!.roomLabel || entry.roomLabel,
                  roomType: data.room!.roomType || entry.roomType,
                  checkInAt: data.room!.checkInAt,
                  checkOutAt: data.room!.checkOutAt,
                  stayPhase: data.room!.stayPhase,
                  stayId: data.room!.stayId,
                  housekeeping: data.room!.housekeeping || "ready",
                  guestNameMasked: data.room!.guestNameMasked || entry.guestNameMasked,
                  guestEmailMasked: data.room!.guestEmailMasked || entry.guestEmailMasked,
                  stayGuests: data.room!.stayGuests || [],
                  guestCounts: data.room!.guestCounts,
                }
              : entry,
          ),
        );
        setError("");
        setFormFor(null);
        if (action === "extend_stay") {
          setNotice(`${data.room.roomLabel}: stay extended by ${data.room.nightsAdded || 1} night.`);
        } else if (action === "check_out") {
          setNotice(
            `${data.room.roomLabel}: checked out · housekeeping Dirty. ${data.unlocksRevoked || 0} unlock(s) cleared.`,
          );
        } else if (action === "check_in") {
          const party = data.room.guestCounts?.total || guest?.party?.length || 1;
          setNotice(
            `${data.room.roomLabel}: checked in (${party} guest${party === 1 ? "" : "s"}). Guest contact saved.`,
          );
        } else if (action === "update_guest") {
          setNotice(`${data.room.roomLabel}: guest contact updated. Verification uses the updated contact.`);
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
          setNotice(
            `${data.room.roomLabel}: ${data.unlocksRevoked || 0} unlock(s) revoked. Guest must verify check-in again.`,
          );
        }
      }
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyToken("");
    }
  }

  async function logout() {
    await fetch("/api/staff/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
    });
    router.replace(loginHref());
  }

  if (!ready) return <div className="hotel-front-desk min-h-dvh" />;

  if (!staff) {
    return (
      <Gate
        title="Front desk sign-in needed"
        detail="Sign in with the hotel front desk account to manage stays."
        href={loginHref()}
        action="Go to staff login"
      />
    );
  }

  if (staff.venue !== "hotel" || (staff.role !== "reception" && staff.role !== "owner")) {
    return (
      <Gate
        title="Front desk only"
        detail="This board is for hotel front desk / owner. Restaurant staff use restaurant boards."
        href={loginHref()}
        action="Back to staff login"
      />
    );
  }

  return (
    <FrontDeskChrome
      slug={slug}
      hotelName={hotelName}
      staff={staff}
      filter={filter}
      counts={counts}
      query={query}
      error={error}
      notice={notice}
      requests={filter === "requests" ? null : <HotelRoomRequestsPanel slug={slug} tone="desk" />}
      stats={stats}
      arrivals={desk?.arrivals.length || 0}
      departures={desk?.departures.length || 0}
      arrivalRooms={(desk?.arrivals || []).map((entry) => entry.roomLabel)}
      departureRooms={(desk?.departures || []).map((entry) => entry.roomLabel)}
      arrivalKeys={(desk?.arrivals || []).map((entry) => entry.bookingId)}
      onFilter={setFilter}
      onQuery={setQuery}
      onLogout={() => void logout()}
    >
      {filter === "today" ? (
        <FrontDeskToday
          slug={slug}
          desk={desk}
          busy={Boolean(busyToken)}
          onError={setError}
          onCheckedIn={(roomLabel) => {
            setNotice(`${roomLabel}: checked in from booking. Guest contact saved.`);
            void load();
          }}
        />
      ) : filter === "requests" ? (
        <HotelRoomRequestsPanel slug={slug} tone="desk" />
      ) : visible.length === 0 ? (
        <div className="fd-empty">
          <p>No rooms here</p>
          <span>Try another menu, or search a different room number.</span>
        </div>
      ) : (
        <>
          {filter === "all" ? (
            <button type="button" className="fd-today-strip" onClick={() => setFilter("today")}>
              Today · {desk?.arrivals.length || 0} arrival{(desk?.arrivals.length || 0) === 1 ? "" : "s"} ·{" "}
              {desk?.departures.length || 0} departure{(desk?.departures.length || 0) === 1 ? "" : "s"}
            </button>
          ) : null}
        <ul className="fd-rooms">
          {visible.map((room) => (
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
        </>
      )}
    </FrontDeskChrome>
  );
}
