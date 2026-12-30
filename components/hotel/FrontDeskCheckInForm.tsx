"use client";

import { useState } from "react";
import type { StayGuestKind } from "@/lib/demo-hotel";

export type CheckInGuestPayload = {
  name: string;
  phone: string;
  email: string;
  nights: number;
  age: number;
  kind: StayGuestKind;
  party: { name: string; age: number; kind: StayGuestKind }[];
};

type PartyDraft = { key: string; name: string; age: string; kind: StayGuestKind };

type Props = {
  roomLabel: string;
  busy: boolean;
  mode?: "check_in" | "update_guest";
  onCancel: () => void;
  onSubmit: (guest: CheckInGuestPayload) => void;
};

export function FrontDeskCheckInForm({
  roomLabel,
  busy,
  mode = "check_in",
  onCancel,
  onSubmit,
}: Props) {
  const isUpdate = mode === "update_guest";
  const [party, setParty] = useState<PartyDraft[]>([]);

  return (
    <form
      className="fd-form mt-4 space-y-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const form = event.currentTarget;
        const data = new FormData(form);
        const kind = String(data.get("kind") || "adult") as StayGuestKind;
        if (kind !== "adult" && kind !== "child") return;
        onSubmit({
          name: String(data.get("name") || ""),
          phone: String(data.get("phone") || ""),
          email: String(data.get("email") || ""),
          nights: Number(data.get("nights") || 1),
          age: Number(data.get("age") || 0),
          kind,
          party: isUpdate
            ? []
            : party.map((entry) => ({
                name: entry.name.trim(),
                age: Number(entry.age),
                kind: entry.kind,
              })),
        });
      }}
    >
      <div>
        <p className="text-sm font-semibold text-neutral-900">
          {isUpdate ? "Update guest contact" : "Check in guest"} · {roomLabel}
        </p>
        <p className="mt-1 text-xs leading-5 text-neutral-600">
          {isUpdate
            ? "OTP for room unlock and room service goes to this email."
            : "Primary contact gets OTP. Add age + Adult/Child, and extra guests if needed."}
        </p>
      </div>
      <label className="block text-xs font-medium text-neutral-700">
        Guest full name
        <input
          name="name"
          required
          minLength={2}
          autoComplete="name"
          placeholder="e.g. Aman Sharma"
          className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
        />
      </label>
      <label className="block text-xs font-medium text-neutral-700">
        Mobile (10 digits)
        <input
          name="phone"
          required
          inputMode="numeric"
          pattern="[6-9][0-9]{9}"
          title="10-digit Indian mobile starting 6–9"
          autoComplete="tel"
          placeholder="98XXXXXXXX"
          className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
        />
      </label>
      <label className="block text-xs font-medium text-neutral-700">
        Email for OTP
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="guest@email.com"
          className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
        />
      </label>
      {!isUpdate ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-medium text-neutral-700">
              Age
              <input
                name="age"
                type="number"
                required
                min={0}
                max={120}
                defaultValue={30}
                className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-neutral-700">
              Adult / Child
              <select
                name="kind"
                required
                defaultValue="adult"
                className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
              >
                <option value="adult">Adult</option>
                <option value="child">Child</option>
              </select>
            </label>
            <label className="block text-xs font-medium text-neutral-700">
              Nights
              <input
                name="nights"
                type="number"
                min={1}
                max={14}
                defaultValue={1}
                className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
              />
            </label>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white px-3 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-neutral-800">Extra guests (age + type)</p>
              <button
                type="button"
                disabled={busy || party.length >= 8}
                onClick={() =>
                  setParty((current) => [
                    ...current,
                    {
                      key: `p_${Date.now().toString(36)}`,
                      name: "",
                      age: "10",
                      kind: "child",
                    },
                  ])
                }
                className="fd-btn-ghost fd-btn-sm h-8 rounded-full border border-neutral-300 px-3 text-xs font-semibold disabled:opacity-60"
              >
                Add guest
              </button>
            </div>
            {party.length === 0 ? (
              <p className="mt-2 text-xs text-neutral-500">Optional — family / group members.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {party.map((entry, index) => (
                  <li key={entry.key} className="grid gap-2 sm:grid-cols-[1fr_4.5rem_6.5rem_auto]">
                    <input
                      required
                      minLength={2}
                      placeholder="Name"
                      value={entry.name}
                      onChange={(event) =>
                        setParty((current) =>
                          current.map((row, i) =>
                            i === index ? { ...row, name: event.target.value } : row,
                          ),
                        )
                      }
                      className="h-10 rounded-xl border border-neutral-300 px-3 text-sm"
                    />
                    <input
                      required
                      type="number"
                      min={0}
                      max={120}
                      value={entry.age}
                      onChange={(event) =>
                        setParty((current) =>
                          current.map((row, i) =>
                            i === index ? { ...row, age: event.target.value } : row,
                          ),
                        )
                      }
                      className="h-10 rounded-xl border border-neutral-300 px-2 text-sm"
                    />
                    <select
                      value={entry.kind}
                      onChange={(event) =>
                        setParty((current) =>
                          current.map((row, i) =>
                            i === index
                              ? { ...row, kind: event.target.value as StayGuestKind }
                              : row,
                          ),
                        )
                      }
                      className="h-10 rounded-xl border border-neutral-300 px-2 text-sm"
                    >
                      <option value="adult">Adult</option>
                      <option value="child">Child</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setParty((current) => current.filter((_, i) => i !== index))}
                      className="fd-btn-danger fd-btn-sm h-10 rounded-full border border-red-200 px-3 text-xs font-semibold text-red-700"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : null}
      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="submit"
          disabled={busy}
          className="fd-btn h-11 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Saving…" : isUpdate ? "Save contact" : "Confirm check-in"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="fd-btn-ghost h-11 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
