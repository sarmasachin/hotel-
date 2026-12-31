"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { hotelOwnerHref } from "@/lib/paths";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

type OwnerHotel = { slug: string; name: string; roomCount: number };
type CreatedStaff = { email: string; role: string };

function staffRoleLabel(role: string) {
  if (role === "kitchen") return "Room service";
  if (role === "housekeeping") return "Housekeeping";
  return "Front desk";
}

function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split(";").map((part) => part.trim());
  const hit = parts.find((part) => part.startsWith(`${name}=`));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : "";
}

export function HotelOwnerHotelSwitch({ slug }: { slug: string }) {
  const router = useRouter();
  const [hotels, setHotels] = useState<OwnerHotel[]>([]);
  const [homeSlug, setHomeSlug] = useState("himalayan-roost");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [reception, setReception] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [createdStaff, setCreatedStaff] = useState<CreatedStaff[]>([]);
  const [createdSlug, setCreatedSlug] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/hotel-owner/hotels", { cache: "no-store", credentials: "same-origin" });
      if (!res.ok) return;
      const data = await safeReadJson<{ hotels?: OwnerHotel[]; homeSlug?: string }>(res);
      if (data?.ok && Array.isArray(data.hotels)) setHotels(data.hotels);
      if (data?.ok && data.homeSlug) setHomeSlug(data.homeSlug);
    } catch {
      // keep existing selector state if background refresh drops
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, slug]);

  async function post(body: Record<string, string>) {
    try {
      const res = await fetch("/api/hotel-owner/hotels", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify(body),
      });
      const data = await safeReadJson<{
        slug?: string;
        hotel?: OwnerHotel;
        staff?: CreatedStaff[];
        hotels?: OwnerHotel[];
      }>(res);
      if (!res.ok || !data?.ok) {
        setError(responseError(res, data, "Couldn't update the hotel details. Please try again."));
        return null;
      }
      if (Array.isArray(data.hotels)) setHotels(data.hotels);
      setError("");
      return data;
    } catch (err) {
      setError(friendlyFetchError(err));
      return null;
    }
  }

  async function switchHotel(next: string) {
    if (!next || next === slug || busy) return;
    setBusy(true);
    const data = await post({ action: "switch", slug: next });
    setBusy(false);
    if (!data?.slug) return;
    setOpen(false);
    router.push(hotelOwnerHref(data.slug));
    router.refresh();
  }

  async function createHotel() {
    if (busy) return;
    setBusy(true);
    const data = await post({
      action: "create",
      name,
      slug: link,
      reception: reception || "Reception",
      phone,
      address,
    });
    setBusy(false);
    if (!data?.hotel) return;
    setName("");
    setLink("");
    setReception("");
    setPhone("");
    setAddress("");
    if (Array.isArray(data.staff) && data.staff.length > 0) {
      setCreatedStaff(data.staff);
      setCreatedSlug(data.hotel.slug);
      setOpen(true);
      return;
    }
    setOpen(false);
    await switchHotel(data.hotel.slug);
  }

  async function openCreatedHotel() {
    if (!createdSlug || busy) return;
    const next = createdSlug;
    setBusy(true);
    const data = await post({ action: "switch", slug: next });
    setBusy(false);
    if (!data?.slug) return;
    setCreatedStaff([]);
    setCreatedSlug("");
    setOpen(false);
    router.push(hotelOwnerHref(data.slug));
    router.refresh();
  }

  async function deleteHotel(target: OwnerHotel) {
    if (busy || target.slug === homeSlug) return;
    if (!window.confirm(`Delete ${target.name}? Rooms, staff logins, and bookings for this hotel will be removed.`)) {
      return;
    }
    setBusy(true);
    const data = await post({ action: "delete", slug: target.slug });
    setBusy(false);
    if (!data?.slug) return;
    setOpen(false);
    router.push(hotelOwnerHref(data.slug));
    router.refresh();
  }

  const current = hotels.find((hotel) => hotel.slug === slug);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((value) => {
            if (createdStaff.length) return true;
            if (!value) void load();
            return !value;
          });
        }}
        className="rounded-full border border-[#eceef5] bg-[#f7f8fc] px-3 py-2 text-sm font-semibold text-[#5d6578]"
      >
        {current?.name || "Switch hotel"}
      </button>
      {open ? (
        <div className="absolute right-0 z-30 mt-2 w-[min(92vw,320px)] rounded-2xl border border-[#eceef5] bg-white p-3 shadow-[0_16px_40px_rgba(31,36,48,0.12)]">
          <p className="px-1 text-xs font-bold uppercase tracking-[0.14em] text-[#7c5cfc]">Your hotels</p>
          <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
            {hotels.map((hotel) => (
              <div key={hotel.slug} className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (createdStaff.length) return;
                    void switchHotel(hotel.slug);
                  }}
                  className={`flex min-w-0 flex-1 items-center justify-between rounded-xl px-3 py-2 text-left text-sm ${
                    hotel.slug === slug ? "bg-[#7c5cfc] font-semibold text-white" : "text-[#1f2430] hover:bg-[#f6f4ff]"
                  }`}
                >
                  <span className="truncate">{hotel.name}</span>
                  <span className={hotel.slug === slug ? "text-white/80" : "text-[#8b93a7]"}>{hotel.roomCount}</span>
                </button>
                {hotel.slug !== homeSlug ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (createdStaff.length) return;
                      void deleteHotel(hotel);
                    }}
                    className="rounded-lg px-2 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          {createdStaff.length ? (
            <div className="mt-3 space-y-2 border-t border-[#eceef5] pt-3">
              <p className="px-1 text-sm font-semibold text-[#1f2430]">Staff logins</p>
              <p className="px-1 text-xs text-[#5d6578]">Set each staff password from Staff after you open this hotel.</p>
              {createdStaff.map((entry) => (
                <div key={entry.email} className="rounded-xl bg-[#f7f8fc] px-3 py-2">
                  <p className="text-xs font-semibold text-[#5d6578]">{staffRoleLabel(entry.role)}</p>
                  <p className="truncate text-sm text-[#1f2430]">{entry.email}</p>
                </div>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={() => void openCreatedHotel()}
                className="w-full rounded-xl bg-[#7c5cfc] px-3 py-2 text-sm font-semibold text-white"
              >
                {busy ? "Opening…" : "Open hotel"}
              </button>
              {error ? <p className="px-1 text-sm text-red-600">{error}</p> : null}
            </div>
          ) : (
          <div className="mt-3 space-y-2 border-t border-[#eceef5] pt-3">
            <p className="px-1 text-sm font-semibold text-[#1f2430]">Add hotel</p>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Hotel name"
              className="w-full rounded-xl border border-[#eceef5] px-3 py-2 text-sm"
            />
            <input
              value={link}
              onChange={(event) => setLink(event.target.value)}
              placeholder="Hotel link, optional"
              className="w-full rounded-xl border border-[#eceef5] px-3 py-2 text-sm"
            />
            <input
              value={reception}
              onChange={(event) => setReception(event.target.value)}
              placeholder="Reception"
              className="w-full rounded-xl border border-[#eceef5] px-3 py-2 text-sm"
            />
            <input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="Phone"
              className="w-full rounded-xl border border-[#eceef5] px-3 py-2 text-sm"
            />
            <input
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="Address"
              className="w-full rounded-xl border border-[#eceef5] px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void createHotel()}
              className="w-full rounded-xl bg-[#7c5cfc] px-3 py-2 text-sm font-semibold text-white"
            >
              {busy ? "Saving…" : "Create hotel"}
            </button>
            {error ? <p className="px-1 text-sm text-red-600">{error}</p> : null}
          </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
