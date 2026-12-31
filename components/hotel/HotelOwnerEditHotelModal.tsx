"use client";

import { useEffect, useState, type FormEvent } from "react";

export type EditableHotel = {
  slug: string;
  name: string;
  reception?: string;
  phone?: string;
  address?: string;
  roomCount: number;
};

export function HotelOwnerEditHotelModal({
  hotel,
  busy,
  onClose,
  onSave,
}: {
  hotel: EditableHotel;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: {
    slug: string;
    name: string;
    reception: string;
    phone: string;
    address: string;
  }) => Promise<string | null>;
}) {
  const [name, setName] = useState(hotel.name);
  const [reception, setReception] = useState(hotel.reception || "Reception");
  const [phone, setPhone] = useState(hotel.phone || "");
  const [address, setAddress] = useState(hotel.address || "");
  const [error, setError] = useState("");

  useEffect(() => {
    if (busy) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const cleanName = name.trim();
    const cleanReception = reception.trim() || "Reception";
    if (cleanName.length < 2 || cleanName.length > 80) {
      setError("Please enter a hotel name between 2 and 80 characters.");
      return;
    }
    if (cleanReception.length < 2 || cleanReception.length > 120) {
      setError("Reception label must be between 2 and 120 characters.");
      return;
    }
    setError("");
    const failed = await onSave({
      slug: hotel.slug,
      name: cleanName,
      reception: cleanReception,
      phone: phone.trim(),
      address: address.trim(),
    });
    if (failed) setError(failed);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#13162b]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-hotel-title"
      onClick={(event) => {
        if (!busy && event.target === event.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="w-full max-w-lg rounded-3xl border border-[#e8ecf4] bg-white p-6 shadow-[0_24px_60px_rgba(19,22,43,0.28)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full bg-[#f4f2ff] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#6d5efc]">
              Edit property
            </span>
            <h3 id="edit-hotel-title" className="mt-2 text-xl font-bold text-[#13162b]">
              Update {hotel.name}
            </h3>
            <p className="mt-0.5 text-xs font-medium text-[#64748b]">qormenu.com/{hotel.slug}/room</p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close edit modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#e2e8f0] text-[#64748b] transition hover:bg-[#f8fafc] hover:text-[#13162b] disabled:opacity-50"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="ho-edit-name" className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                Hotel name <span className="text-red-500">*</span>
              </label>
              <span className="text-[11px] font-medium text-[#94a3b8]">{name.trim().length}/80</span>
            </div>
            <input
              id="ho-edit-name"
              value={name}
              maxLength={80}
              onChange={(e) => { setName(e.target.value); if (error) setError(""); }}
              placeholder="e.g. Pine Crest Resort"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#dbe2ee] bg-[#fbfcfe] px-3.5 text-sm font-medium text-[#13162b] outline-none transition placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:bg-white focus:ring-4 focus:ring-[#6d5efc]/12"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ho-edit-reception" className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                Reception label
              </label>
              <input
                id="ho-edit-reception"
                value={reception}
                maxLength={120}
                onChange={(e) => setReception(e.target.value)}
                placeholder="Reception · Ext 9"
                className="mt-1.5 h-11 w-full rounded-xl border border-[#dbe2ee] bg-[#fbfcfe] px-3.5 text-sm font-medium text-[#13162b] outline-none transition placeholder:text-[#94a3b8] focus:border-[#6d5efc] focus:bg-white focus:ring-4 focus:ring-[#6d5efc]/12"
              />
            </div>
            <div>
              <label htmlFor="ho-edit-phone" className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                Phone number
              </label>
              <input
                id="ho-edit-phone"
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
              <label htmlFor="ho-edit-address" className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                Full address
              </label>
              <span className="text-[11px] font-medium text-[#94a3b8]">{address.trim().length}/160</span>
            </div>
            <textarea
              id="ho-edit-address"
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

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-4 text-sm font-semibold text-[#475569] hover:bg-[#f8fafc] disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="h-10 rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-5 text-sm font-semibold text-white shadow-[0_10px_22px_rgba(109,94,252,0.28)] transition hover:opacity-95 disabled:opacity-60"
          >
            {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
