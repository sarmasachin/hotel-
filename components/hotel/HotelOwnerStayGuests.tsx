"use client";

import { useState } from "react";
import {
  formatStayGuestKind,
  type StayGuest,
  type StayGuestKind,
} from "@/lib/demo-hotel";
import { HoPill } from "@/components/hotel/HotelOwnerUi";

export function HotelOwnerStayGuests({
  guests,
  busy,
  onAdd,
  onUpdate,
  onDelete,
}: {
  guests: StayGuest[];
  busy: boolean;
  onAdd: (guest: { name: string; age: number; kind: StayGuestKind }) => void;
  onUpdate: (guestId: string, guest: { name: string; age: number; kind: StayGuestKind }) => void;
  onDelete: (guestId: string) => void;
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const adults = guests.filter((guest) => guest.kind === "adult").length;
  const children = guests.filter((guest) => guest.kind === "child").length;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">Guests on this stay</h3>
          <p className="mt-1 text-sm text-[#8b93a7]">
            {guests.length} {guests.length === 1 ? "guest" : "guests"} · {adults} adult · {children} child. Add a guest, update details, or delete a guest. One guest must remain.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setEditingId(null);
            setShowAdd((value) => !value);
          }}
          className="ho-btn"
        >
          {showAdd ? "Close form" : "Add guest"}
        </button>
      </div>

      {showAdd ? (
        <GuestForm
          busy={busy}
          submitLabel="Add guest"
          onCancel={() => setShowAdd(false)}
          onSubmit={(guest) => {
            onAdd(guest);
            setShowAdd(false);
          }}
        />
      ) : null}

      <ul className="mt-4 space-y-3 lg:hidden">
        {guests.map((guest) =>
          editingId === guest.id ? (
            <li key={guest.id}>
              <GuestForm
                busy={busy}
                initial={guest}
                submitLabel="Update guest"
                onCancel={() => setEditingId(null)}
                onSubmit={(next) => {
                  onUpdate(guest.id, next);
                  setEditingId(null);
                }}
              />
            </li>
          ) : (
            <li key={guest.id} className="rounded-xl border border-[#eceef5] px-3 py-3">
              <p className="font-semibold">{guest.name}</p>
              <p className="mt-1 text-sm text-[#5d6578]">Age {guest.age}</p>
              <div className="mt-2">
                <HoPill tone={guest.kind === "child" ? "info" : "brand"}>{formatStayGuestKind(guest.kind)}</HoPill>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setShowAdd(false);
                    setEditingId(guest.id);
                  }}
                  className="ho-btn-ghost ho-btn-sm"
                >
                  Update
                </button>
                <button type="button" disabled={busy || guests.length <= 1} onClick={() => onDelete(guest.id)} className="ho-btn-danger ho-btn-sm">
                  Delete
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
      <div className="mt-4 hidden overflow-x-auto lg:block">
        <table className="ho-table min-w-[560px]">
          <thead>
            <tr>
              <th>Guest</th>
              <th>Age</th>
              <th>Type</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {guests.map((guest) =>
              editingId === guest.id ? (
                <tr key={guest.id}>
                  <td colSpan={4}>
                    <GuestForm
                      busy={busy}
                      initial={guest}
                      submitLabel="Update guest"
                      onCancel={() => setEditingId(null)}
                      onSubmit={(next) => {
                        onUpdate(guest.id, next);
                        setEditingId(null);
                      }}
                    />
                  </td>
                </tr>
              ) : (
                <tr key={guest.id}>
                  <td className="font-semibold">{guest.name}</td>
                  <td>{guest.age}</td>
                  <td>
                    <HoPill tone={guest.kind === "child" ? "info" : "brand"}>{formatStayGuestKind(guest.kind)}</HoPill>
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setShowAdd(false);
                          setEditingId(guest.id);
                        }}
                        className="ho-btn-ghost ho-btn-sm"
                      >
                        Update
                      </button>
                      <button type="button" disabled={busy || guests.length <= 1} onClick={() => onDelete(guest.id)} className="ho-btn-danger ho-btn-sm">
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GuestForm({
  busy,
  initial,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  busy: boolean;
  initial?: StayGuest;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (guest: { name: string; age: number; kind: StayGuestKind }) => void;
}) {
  return (
    <form
      className="mt-4 grid gap-3 rounded-2xl border border-[#eceef5] bg-[#f4f6fb] px-4 py-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const data = new FormData(event.currentTarget);
        const kind = String(data.get("kind") || "adult") as StayGuestKind;
        if (kind !== "adult" && kind !== "child") return;
        onSubmit({
          name: String(data.get("name") || ""),
          age: Number(data.get("age") || 0),
          kind,
        });
      }}
    >
      <label className="block text-xs font-medium text-[#5d6578] sm:col-span-2">
        Guest name
        <input name="name" required minLength={2} maxLength={80} defaultValue={initial?.name || ""} className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-white px-3 text-sm" />
      </label>
      <label className="block text-xs font-medium text-[#5d6578]">
        Age
        <input name="age" type="number" required min={0} max={120} defaultValue={initial?.age ?? 18} className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-white px-3 text-sm" />
      </label>
      <label className="block text-xs font-medium text-[#5d6578]">
        Adult or child
        <select name="kind" required defaultValue={initial?.kind || "adult"} className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-white px-3 text-sm">
          <option value="adult">Adult</option>
          <option value="child">Child</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button type="submit" disabled={busy} className="ho-btn">
          {busy ? "Saving…" : submitLabel}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="ho-btn-ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}
