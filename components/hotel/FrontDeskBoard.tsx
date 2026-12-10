"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FrontDeskRoomCard } from "@/components/hotel/FrontDeskRoomCard";
import type { HousekeepingStatus } from "@/lib/hotel-housekeeping";
import { formatHousekeepingStatus } from "@/lib/hotel-housekeeping";
import { hotelOwnerHref, loginHref, roomServiceHref } from "@/lib/paths";

type StaffUser = {
  email: string;
  role: string;
  slug: string;
  name: string;
  venue?: string;
};

type StayPhase = "not_started" | "active" | "checked_out";

type DeskRoom = {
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

type Filter = "all" | "active" | "ended" | "hk";

export function FrontDeskBoard({ slug }: { slug: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [hotelName, setHotelName] = useState("");
  const [rooms, setRooms] = useState<DeskRoom[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState("");
  const [busyToken, setBusyToken] = useState("");
  const [notice, setNotice] = useState("");
  const [origin, setOrigin] = useState("");
  const [formFor, setFormFor] = useState<{
    token: string;
    mode: "check_in" | "update_guest";
  } | null>(null);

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
    if (!sessionData.user || sessionData.user.slug !== slug) {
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

    const roomsRes = await fetch(`/api/front-desk/rooms?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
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
    if (!roomsRes.ok || !roomsData.ok || !roomsData.hotel) {
      setError(roomsData.error || "Could not load front desk rooms.");
      setReady(true);
      return;
    }
    setHotelName(roomsData.hotel.name);
    setRooms(roomsData.hotel.rooms);
    setError("");
    setReady(true);
  }, [router, slug]);

  useEffect(() => {
    setOrigin(window.location.origin);
    void load();
    const tick = window.setInterval(() => {
      void load();
    }, 4000);
    return () => window.clearInterval(tick);
  }, [load]);

  const visible = useMemo(() => {
    return rooms.filter((room) => {
      if (filter === "active") return room.stayPhase === "active";
      if (filter === "ended") return room.stayPhase === "checked_out" || room.stayPhase === "not_started";
      if (filter === "hk") return (room.housekeeping || "ready") !== "ready";
      return true;
    });
  }, [rooms, filter]);

  const counts = useMemo(
    () => ({
      all: rooms.length,
      active: rooms.filter((room) => room.stayPhase === "active").length,
      ended: rooms.filter((room) => room.stayPhase !== "active").length,
      hk: rooms.filter((room) => (room.housekeeping || "ready") !== "ready").length,
    }),
    [rooms],
  );

  async function runAction(room: DeskRoom, action: DeskAction, guest?: ActionPayload) {
    if (busyToken) return;
    if (action === "revoke_unlocks") {
      const ok = window.confirm(
        `Revoke unlocks for ${room.roomLabel}? Guest must verify OTP again on the room QR.`,
      );
      if (!ok) return;
    }
    if (action === "check_out") {
      const ok = window.confirm(
        `Check out ${room.roomLabel}? Settle Stay bill first if unpaid. Guest unlock ends and Wi‑Fi rotates.`,
      );
      if (!ok) return;
    }
    if (action === "delete_stay_guest") {
      if (!window.confirm("Delete this guest from the stay?")) return;
    }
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
        unlocksRevoked?: number;
        room?: DeskRoom & { nightsAdded?: number; nights?: number };
      };
      if (!response.ok || !data.ok || !data.room) {
        setError(data.error || "Could not update room.");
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
            `${data.room.roomLabel}: checked in (${party} guest${party === 1 ? "" : "s"}). OTP email saved.`,
          );
        } else if (action === "update_guest") {
          setNotice(`${data.room.roomLabel}: guest contact updated. Next OTP uses the new email.`);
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
            `${data.room.roomLabel}: ${data.unlocksRevoked || 0} unlock(s) revoked. Guest must OTP again.`,
          );
        }
      }
    } catch {
      setError("Network error. Try again.");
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

  if (!ready) return <div className="min-h-dvh bg-white" />;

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
    <div className="min-h-dvh bg-neutral-50 text-neutral-900">
      <div className="mx-auto w-full max-w-3xl px-4 pb-12 pt-5">
        <header className="rounded-3xl border border-neutral-200 bg-white px-5 py-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-neutral-500">Front desk</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight">{hotelName || "Hotel"}</h1>
              <p className="mt-1 text-sm text-neutral-600">
                {staff.name} · check-in / check-out · guest OTP email · {rooms.length} rooms
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={roomServiceHref(slug)}
                className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-4 text-sm font-semibold"
              >
                Room service
              </Link>
              {staff.role === "owner" ? (
                <Link
                  href={hotelOwnerHref(slug)}
                  className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-4 text-sm font-semibold"
                >
                  Hotel admin
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => void logout()}
                className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold"
              >
                Sign out
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4" role="tablist" aria-label="Front desk filters">
            {(
              [
                ["all", "All", counts.all],
                ["active", "Active", counts.active],
                ["ended", "Ended", counts.ended],
                ["hk", "Housekeeping", counts.hk],
              ] as const
            ).map(([id, label, count]) => {
              const selected = filter === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setFilter(id)}
                  className={`rounded-2xl px-3 py-3 text-sm font-semibold ${
                    selected ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white"
                  }`}
                >
                  {label}
                  <span className={`mt-1 block text-xs ${selected ? "text-neutral-300" : "text-neutral-500"}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </header>

        {error ? (
          <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            {notice}
          </p>
        ) : null}

        {visible.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-dashed border-neutral-300 bg-white px-5 py-14 text-center">
            <p className="text-lg font-semibold">No rooms here</p>
            <p className="mt-2 text-sm text-neutral-600">
              Active stays show under Active. Ended / not started show under Ended.
            </p>
          </div>
        ) : (
          <ul className="mt-6 space-y-4">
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
        )}
      </div>
    </div>
  );
}

function Gate({ title, detail, href, action }: { title: string; detail: string; href: string; action: string }) {
  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="mx-auto w-full max-w-md px-6 py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-neutral-600">{detail}</p>
        <Link
          href={href}
          className="mt-8 flex h-12 w-full items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white"
        >
          {action}
        </Link>
      </div>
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
