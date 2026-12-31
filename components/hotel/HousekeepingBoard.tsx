"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { HotelHousekeepingControls } from "@/components/hotel/HotelHousekeepingControls";
import { HotelRoomRequestsPanel } from "@/components/hotel/HotelRoomRequestsPanel";
import { HousekeepingChrome, HousekeepingGate, type HouseFilter } from "@/components/hotel/HousekeepingChrome";
import { formatHousekeepingStatus, type HousekeepingStatus } from "@/lib/hotel-housekeeping";
import { loginHref } from "@/lib/paths";
import { startClientPoll } from "@/lib/client-poll";
import { staffSessionCanOpenHotel } from "@/lib/hotel-staff-client";
import { useHotelNotify } from "@/lib/hotel-notify";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type StaffUser = {
  email: string;
  role: string;
  slug: string;
  name: string;
  venue?: string;
  hotelSlugs?: string[];
};

type HouseRoom = {
  room: string;
  roomLabel: string;
  roomType: string;
  roomToken: string;
  housekeeping: HousekeepingStatus;
  stayPhase: "not_started" | "active" | "checked_out";
};

function stayLabel(phase: HouseRoom["stayPhase"]) {
  if (phase === "active") return "Occupied";
  if (phase === "not_started") return "Arriving";
  return "Vacant";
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

export function HousekeepingBoard({ slug }: { slug: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [hotelName, setHotelName] = useState("Hotel");
  const [rooms, setRooms] = useState<HouseRoom[]>([]);
  const [filter, setFilter] = useState<HouseFilter>("work");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyToken, setBusyToken] = useState("");
  useHotelNotify(
    rooms.filter((room) => room.housekeeping === "dirty").map((room) => `dirty:${room.roomToken}`),
    ready && Boolean(staff),
  );

  const load = useCallback(async () => {
    const sessionRes = await fetch("/api/staff/session", {
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!sessionRes.ok) {
      setStaff(null);
      setReady(true);
      return;
    }
    const sessionData = (await sessionRes.json()) as { user?: StaffUser };
    if (!sessionData.user || !staffSessionCanOpenHotel(sessionData.user, slug)) {
      setStaff(null);
      setReady(true);
      return;
    }
    setStaff(sessionData.user);
    if (sessionData.user.venue !== "hotel") {
      setReady(true);
      return;
    }
    if (sessionData.user.role !== "housekeeping" && sessionData.user.role !== "owner") {
      setReady(true);
      return;
    }

    const roomsRes = await fetch(`/api/housekeeping/rooms?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    if (roomsRes.status === 401 || roomsRes.status === 403) {
      setError(roomsRes.status === 403 ? "Housekeeping access required." : "Sign in required.");
      setReady(true);
      return;
    }
    const data = (await roomsRes.json()) as {
      ok?: boolean;
      error?: string;
      hotel?: { name?: string; rooms?: HouseRoom[] };
    };
    if (!roomsRes.ok || !data?.ok || !data.hotel) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't load housekeeping rooms."));
      setReady(true);
      return;
    }
    setHotelName(data.hotel.name || "Hotel");
    setRooms(data.hotel.rooms || []);
    setError("");
    setReady(true);
  }, [slug]);

  useEffect(() => startClientPoll(load, 8000), [load]);

  async function setStatus(token: string, housekeeping: HousekeepingStatus) {
    if (busyToken) return;
    setBusyToken(token);
    setNotice("");
    try {
      const response = await fetch("/api/housekeeping/actions", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, token, housekeeping }),
      });
      const data = await safeReadJson<{
        room?: { roomLabel?: string; housekeeping?: HousekeepingStatus };
      }>(response);
      if (!response.ok || !data?.ok || !data.room) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't update housekeeping."));
        return;
      }
      setRooms((current) =>
        current.map((room) =>
          room.roomToken === token ? { ...room, housekeeping: data.room!.housekeeping || room.housekeeping } : room,
        ),
      );
      setNotice(`${data.room.roomLabel}: ${formatHousekeepingStatus(data.room.housekeeping)}.`);
      setError("");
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

  if (!ready) return <div className="hotel-housekeeping min-h-dvh" />;

  if (!staff) {
    return (
      <HousekeepingGate
        title="Housekeeping sign-in needed"
        detail="Sign in with a housekeeping account to update room cleaning."
        href={loginHref()}
        action="Go to staff login"
      />
    );
  }

  if (staff.venue !== "hotel" || (staff.role !== "housekeeping" && staff.role !== "owner")) {
    return (
      <HousekeepingGate
        title="Housekeeping only"
        detail="This board is for hotel housekeeping. Front desk and room service use their own screens."
        href={loginHref()}
        action="Back to staff login"
      />
    );
  }

  const counts = {
    work: rooms.filter((room) => room.housekeeping !== "ready").length,
    all: rooms.length,
    dirty: rooms.filter((room) => room.housekeeping === "dirty").length,
    cleaning: rooms.filter((room) => room.housekeeping === "cleaning").length,
    ready: rooms.filter((room) => room.housekeeping === "ready").length,
  };
  const visible = rooms.filter((room) => {
    if (filter === "work") return room.housekeeping !== "ready";
    if (filter === "dirty" || filter === "cleaning" || filter === "ready") return room.housekeeping === filter;
    return true;
  });

  return (
    <HousekeepingChrome
      slug={slug}
      hotelName={hotelName}
      staffName={staff.name}
      owner={staff.role === "owner"}
      filter={filter}
      counts={counts}
      error={error}
      notice={notice}
      requests={<HotelRoomRequestsPanel slug={slug} tone="house" />}
      onFilter={setFilter}
      onLogout={() => void logout()}
    >
      {visible.length === 0 ? (
        <div className="hk-empty">
          <p>{filter === "all" ? "No rooms yet" : "No rooms here"}</p>
          <span>{filter === "work" ? "Every room is ready." : "Try another housekeeping menu."}</span>
        </div>
      ) : (
        <ul className="hk-rooms">
          {visible.map((room) => (
            <li key={room.roomToken} className="hk-room">
              <div className="hk-room-top">
                <div>
                  <h2>{room.roomLabel}</h2>
                  <p>
                    {room.roomType} · {stayLabel(room.stayPhase)}
                  </p>
                </div>
                <span className={`hk-pill is-${room.housekeeping}`}>{formatHousekeepingStatus(room.housekeeping)}</span>
              </div>
              <HotelHousekeepingControls
                status={room.housekeeping}
                busy={busyToken === room.roomToken}
                onChange={(next) => void setStatus(room.roomToken, next)}
              />
            </li>
          ))}
        </ul>
      )}
    </HousekeepingChrome>
  );
}
