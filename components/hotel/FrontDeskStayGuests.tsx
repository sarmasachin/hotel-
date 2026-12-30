"use client";

import { useState } from "react";
import {
  formatStayGuestKind,
  type StayGuest,
  type StayGuestKind,
} from "@/lib/demo-hotel";

type Props = {
  guests: StayGuest[];
  busy: boolean;
  onAdd: (guest: { name: string; age: number; kind: StayGuestKind }) => void;
  onUpdate: (guestId: string, guest: { name: string; age: number; kind: StayGuestKind }) => void;
  onDelete: (guestId: string) => void;
};

export function FrontDeskStayGuests({ guests, busy, onAdd, onUpdate, onDelete }: Props) {
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const adults = guests.filter((guest) => guest.kind === "adult").length;
  const children = guests.filter((guest) => guest.kind === "child").length;

  return (
    <div className="fd-panel">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3>Guests on stay</h3>
          <p className="fd-hint">
            {guests.length} total · {adults} adult · {children} child — add / edit / delete
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setEditingId(null);
            setShowAdd((value) => !value);
          }}
          className="fd-btn-ghost fd-btn-sm"
        >
          {showAdd ? "Close" : "Add guest"}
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

      <ul className="mt-3 space-y-2">
        {guests.map((guest) =>
          editingId === guest.id ? (
            <li key={guest.id}>
              <GuestForm
                busy={busy}
                initial={guest}
                submitLabel="Save guest"
                onCancel={() => setEditingId(null)}
                onSubmit={(next) => {
                  onUpdate(guest.id, next);
                  setEditingId(null);
                }}
              />
            </li>
          ) : (
            <li
              key={guest.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#eceef5] bg-white px-3 py-3"
            >
              <div>
                <p className="text-sm font-semibold">{guest.name}</p>
                <p className="fd-hint">
                  Age {guest.age} · {formatStayGuestKind(guest.kind)}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setShowAdd(false);
                    setEditingId(guest.id);
                  }}
                  className="fd-btn-ghost fd-btn-sm"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy || guests.length <= 1}
                  onClick={() => onDelete(guest.id)}
                  className="fd-btn-danger fd-btn-sm"
                >
                  Delete
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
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
      className="mt-3 grid gap-2 rounded-xl border border-[#eceef5] bg-white px-3 py-3 sm:grid-cols-[1fr_4.5rem_7rem_auto_auto]"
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
      <input
        name="name"
        required
        minLength={2}
        maxLength={80}
        defaultValue={initial?.name || ""}
        placeholder="Guest name"
        className="h-10"
      />
      <input
        name="age"
        type="number"
        required
        min={0}
        max={120}
        defaultValue={initial?.age ?? 10}
        className="h-10"
      />
      <select name="kind" required defaultValue={initial?.kind || "adult"} className="h-10">
        <option value="adult">Adult</option>
        <option value="child">Child</option>
      </select>
      <button type="submit" disabled={busy} className="fd-btn fd-btn-sm">
        {busy ? "…" : submitLabel}
      </button>
      <button type="button" disabled={busy} onClick={onCancel} className="fd-btn-ghost fd-btn-sm">
        Cancel
      </button>
    </form>
  );
}
