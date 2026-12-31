"use client";

import { useState } from "react";
import Link from "next/link";
import { BackToWebsite } from "@/components/BackToWebsite";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

export function GuestReserveForm({ slug, restaurantName, menuPath }: { slug: string; restaurantName: string; menuPath: string }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [party, setParty] = useState("2");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, name, phone, party: Number(party), date, time, note }),
      });
      const data = await safeReadJson<{ reservation?: { id: string } }>(response);
      if (!response.ok || !data?.ok) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't save the reservation."));
        return;
      }
      setDone(`Reservation ${data.reservation?.id || ""} sent. Staff will confirm.`);
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="mx-auto w-full max-w-md px-4 py-6">
        <div className="flex items-center justify-between gap-3">
          <Link href={menuPath} className="text-sm font-medium text-neutral-600">
            ← Menu
          </Link>
          <BackToWebsite className="text-sm font-medium text-neutral-600" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Reserve a table</h1>
        <p className="mt-1 text-sm text-neutral-500">{restaurantName}</p>
        {done ? (
          <p className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-4 text-sm">{done}</p>
        ) : (
          <div className="mt-6 space-y-3">
            <label className="block text-sm text-neutral-600">
              Name
              <input value={name} onChange={(event) => setName(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3" />
            </label>
            <label className="block text-sm text-neutral-600">
              Mobile
              <input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="numeric" maxLength={10} className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3" />
            </label>
            <label className="block text-sm text-neutral-600">
              Guests
              <input value={party} onChange={(event) => setParty(event.target.value)} type="number" min={1} max={20} className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3" />
            </label>
            <label className="block text-sm text-neutral-600">
              Date
              <input value={date} onChange={(event) => setDate(event.target.value)} type="date" className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3" />
            </label>
            <label className="block text-sm text-neutral-600">
              Time
              <input value={time} onChange={(event) => setTime(event.target.value)} type="time" className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3" />
            </label>
            <label className="block text-sm text-neutral-600">
              Note
              <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={120} className="mt-1 h-11 w-full rounded-xl border border-neutral-300 px-3" />
            </label>
            {error ? <p className="text-sm text-red-700">{error}</p> : null}
            <button type="button" disabled={busy} onClick={() => void submit()} className="h-12 w-full rounded-full bg-neutral-900 text-sm font-semibold text-white disabled:opacity-60">
              {busy ? "Sending…" : "Request reservation"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
