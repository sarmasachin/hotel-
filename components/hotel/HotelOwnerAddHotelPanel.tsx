"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import {
  HotelOwnerAddHotelPreview,
  HotelOwnerCreatedHotelCard,
  type CreatedHotelStaff,
} from "@/components/hotel/HotelOwnerAddHotelPreview";
import { HotelOwnerPropertiesGrid, type OwnerHotelRow } from "@/components/hotel/HotelOwnerPropertiesGrid";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";
import { hotelOwnerHref } from "@/lib/paths";

function toSlug(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

export function HotelOwnerAddHotelPanel({
  slug,
  onHotelRenamed,
}: {
  slug: string;
  onHotelRenamed?: (nextName: string) => void;
}) {
  const router = useRouter();
  const [hotels, setHotels] = useState<OwnerHotelRow[]>([]);
  const [homeSlug, setHomeSlug] = useState("himalayan-roost");
  const [name, setName] = useState("");
  const [linkInput, setLinkInput] = useState("");
  const [linkEdited, setLinkEdited] = useState(false);
  const [reception, setReception] = useState("Reception");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [createdHotel, setCreatedHotel] = useState<OwnerHotelRow | null>(null);
  const [createdStaff, setCreatedStaff] = useState<CreatedHotelStaff[]>([]);

  const effectiveSlug = useMemo(
    () => (linkEdited ? toSlug(linkInput) : toSlug(name)),
    [linkEdited, linkInput, name],
  );
  const totalRooms = useMemo(() => hotels.reduce((sum, h) => sum + (h.roomCount || 0), 0), [hotels]);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/hotel-owner/hotels", { cache: "no-store", credentials: "same-origin" });
      if (!res.ok) return;
      const data = await safeReadJson<{ hotels?: OwnerHotelRow[]; homeSlug?: string }>(res);
      if (data?.ok && Array.isArray(data.hotels)) setHotels(data.hotels);
      if (data?.ok && data.homeSlug) setHomeSlug(data.homeSlug);
    } catch {
      // ignore transient poll errors
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load, slug]);

  async function postAction(body: Record<string, string>) {
    try {
      const res = await fetch("/api/hotel-owner/hotels", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify(body),
      });
      const data = await safeReadJson<{
        slug?: string;
        hotel?: OwnerHotelRow;
        staff?: CreatedHotelStaff[];
        hotels?: OwnerHotelRow[];
      }>(res);
      if (!res.ok || !data?.ok) {
        const msg = responseError(res, data, "Couldn't complete this hotel update. Please try again.");
        setError(msg);
        return { data: null, error: msg };
      }
      if (Array.isArray(data.hotels)) setHotels(data.hotels);
      setError("");
      return { data, error: "" };
    } catch (err) {
      const msg = friendlyFetchError(err);
      setError(msg);
      return { data: null, error: msg };
    }
  }

  function resetForm() {
    setName("");
    setLinkInput("");
    setLinkEdited(false);
    setReception("Reception");
    setPhone("");
    setAddress("");
    setError("");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      setError("Please enter a hotel name between 2 and 80 characters.");
      return;
    }
    if (effectiveSlug.length < 3) {
      setError("Hotel link must be at least 3 letters, numbers, or hyphens.");
      return;
    }
    setBusy(true);
    setNotice("");
    const { data } = await postAction({
      action: "create",
      name: cleanName,
      slug: effectiveSlug,
      reception: reception.trim() || "Reception",
      phone: phone.trim(),
      address: address.trim(),
    });
    setBusy(false);
    if (!data?.hotel) return;
    resetForm();
    if (Array.isArray(data.staff) && data.staff.length > 0) {
      setCreatedHotel(data.hotel);
      setCreatedStaff(data.staff);
      return;
    }
    await handleSwitch(data.hotel.slug);
  }

  async function handleSwitch(nextSlug: string) {
    if (!nextSlug || busy) return;
    setBusy(true);
    const { data } = await postAction({ action: "switch", slug: nextSlug });
    setBusy(false);
    if (!data?.slug) return;
    router.push(hotelOwnerHref(data.slug));
    router.refresh();
  }

  async function handleUpdate(payload: {
    slug: string;
    name: string;
    reception: string;
    phone: string;
    address: string;
  }): Promise<string | null> {
    if (busy) return null;
    setBusy(true);
    setNotice("");
    const { data, error: errMsg } = await postAction({ action: "update", ...payload });
    setBusy(false);
    if (!data?.hotel) return errMsg || "Couldn't update hotel details. Please try again.";
    setError("");
    if (createdHotel?.slug === data.hotel.slug) setCreatedHotel(data.hotel);
    setNotice(`${data.hotel.name} details updated.`);
    if (data.hotel.slug === slug) onHotelRenamed?.(data.hotel.name);
    return null;
  }

  async function handleDelete(target: OwnerHotelRow) {
    if (busy || target.slug === homeSlug) return;
    setBusy(true);
    const { data } = await postAction({ action: "delete", slug: target.slug });
    setBusy(false);
    if (!data?.slug) return;
    if (createdHotel?.slug === target.slug) {
      setCreatedHotel(null);
      setCreatedStaff([]);
    }
    setNotice(`${target.name} has been deleted.`);
    if (target.slug === slug) {
      router.push(hotelOwnerHref(data.slug));
      router.refresh();
    }
  }

  return (
    <div className="space-y-7 pb-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#13162b] via-[#1c2142] to-[#342370] p-6 text-white shadow-[0_20px_50px_rgba(19,22,43,0.18)] md:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#7c5cfc]/30 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-indigo-400/20 blur-3xl" aria-hidden />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#ddd6fe]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Multi-property workspace
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight md:text-3xl">
              Add a new hotel
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-200/90">
              Launch another branch in under a minute — complete with door QR ordering, a pre-loaded
              room-service menu, staff logins, and separate GST billing.
            </p>
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-3 sm:w-auto">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">Hotels</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{hotels.length}</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">Total rooms</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{totalRooms}</p>
            </div>
          </div>
        </div>
      </section>

      {notice ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {notice}
        </div>
      ) : null}

      {error && createdHotel ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      ) : null}

      {createdHotel ? (
        <HotelOwnerCreatedHotelCard
          hotel={createdHotel}
          staff={createdStaff}
          busy={busy}
          onOpen={() => void handleSwitch(createdHotel.slug)}
          onAddAnother={() => { setCreatedHotel(null); setCreatedStaff([]); }}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-3xl border border-[#e8ecf4] bg-white p-6 shadow-[0_10px_30px_rgba(19,22,43,0.04)] md:p-7 lg:col-span-7"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#13162b]">Property details</h3>
                <p className="mt-0.5 text-sm text-[#64748b]">Fill in the basics — you can update everything later in Control.</p>
              </div>
              <span className="rounded-full bg-[#f4f2ff] px-2.5 py-1 text-[11px] font-bold text-[#6d5efc]">Step 1 of 1</span>
            </div>

            <div className="mt-6 space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="ho-add-name" className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Hotel name <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] font-medium text-[#94a3b8]">{name.trim().length}/80</span>
                </div>
                <input
                  id="ho-add-name"
                  value={name}
                  maxLength={80}
                  onChange={(e) => { setName(e.target.value); if (error) setError(""); }}
                  placeholder="e.g. Pine Crest Resort"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#dbe2ee] bg-[#fbfcfe] px-3.5 text-sm font-medium text-[#13162b] outline-none transition placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:bg-white focus:ring-4 focus:ring-[#6d5efc]/12"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="ho-add-slug" className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Hotel URL link
                  </label>
                  {linkEdited ? (
                    <button
                      type="button"
                      onClick={() => { setLinkEdited(false); setLinkInput(""); }}
                      className="text-[11px] font-semibold text-[#6d5efc] hover:underline"
                    >
                      Auto-generate
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-[#94a3b8]">Auto from name</span>
                  )}
                </div>
                <div className="mt-1.5 flex h-11 overflow-hidden rounded-xl border border-[#dbe2ee] bg-[#fbfcfe] transition focus-within:border-[#6d5efc] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#6d5efc]/12">
                  <span className="flex shrink-0 items-center border-r border-[#e2e8f0] bg-[#f1f5f9] px-3 text-xs font-semibold text-[#64748b]">
                    qormenu.com/
                  </span>
                  <input
                    id="ho-add-slug"
                    value={linkEdited ? linkInput : effectiveSlug}
                    maxLength={40}
                    onChange={(e) => { setLinkEdited(true); setLinkInput(e.target.value.toLowerCase()); if (error) setError(""); }}
                    placeholder="pine-crest-resort"
                    className="min-w-0 flex-1 bg-transparent px-3 text-sm font-medium text-[#13162b] outline-none placeholder:text-[#94a3b8]"
                  />
                </div>
                <p className="mt-1 text-xs text-[#94a3b8]">Letters, numbers, and hyphens only (3–40 chars).</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ho-add-reception" className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Reception label
                  </label>
                  <input
                    id="ho-add-reception"
                    value={reception}
                    maxLength={120}
                    onChange={(e) => setReception(e.target.value)}
                    placeholder="Reception · Ext 9"
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#dbe2ee] bg-[#fbfcfe] px-3.5 text-sm font-medium text-[#13162b] outline-none transition placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:bg-white focus:ring-4 focus:ring-[#6d5efc]/12"
                  />
                </div>
                <div>
                  <label htmlFor="ho-add-phone" className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Phone number
                  </label>
                  <input
                    id="ho-add-phone"
                    value={phone}
                    maxLength={40}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#dbe2ee] bg-[#fbfcfe] px-3.5 text-sm font-medium text-[#13162b] outline-none transition placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:bg-white focus:ring-4 focus:ring-[#6d5efc]/12"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="ho-add-address" className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Full address
                  </label>
                  <span className="text-[11px] font-medium text-[#94a3b8]">{address.trim().length}/160</span>
                </div>
                <textarea
                  id="ho-add-address"
                  rows={2}
                  maxLength={160}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Mall Road, Manali, Himachal Pradesh"
                  className="mt-1.5 w-full resize-none rounded-xl border border-[#dbe2ee] bg-[#fbfcfe] px-3.5 py-2.5 text-sm font-medium text-[#13162b] outline-none transition placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:bg-white focus:ring-4 focus:ring-[#6d5efc]/12"
                />
              </div>
            </div>

            {error ? (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
                {error}
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-6 text-sm font-semibold text-white shadow-[0_12px_26px_rgba(109,94,252,0.3)] transition hover:opacity-95 disabled:opacity-60 sm:flex-none"
              >
                {busy ? "Creating hotel…" : "+ Create hotel"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={resetForm}
                className="h-12 rounded-xl border border-[#e2e8f0] bg-white px-5 text-sm font-semibold text-[#475569] transition hover:bg-[#f8fafc] disabled:opacity-60"
              >
                Clear form
              </button>
            </div>
          </form>

          <HotelOwnerAddHotelPreview
            name={name}
            slug={effectiveSlug}
            reception={reception}
            phone={phone}
            address={address}
          />
        </div>
      )}

      <HotelOwnerPropertiesGrid
        hotels={hotels}
        activeSlug={slug}
        homeSlug={homeSlug}
        busy={busy}
        error={error}
        onSwitch={(next) => void handleSwitch(next)}
        onUpdate={handleUpdate}
        onDelete={(target) => void handleDelete(target)}
      />
    </div>
  );
}
