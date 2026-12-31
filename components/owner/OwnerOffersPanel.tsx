"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { friendlyAppError, safeReadJson } from "@/lib/app-error";

type Offer = {
  id: string;
  code: string;
  kind: "percent" | "flat";
  value: number;
  minSubtotal: number;
  active: boolean;
};

export function OwnerOffersPanel({ slug }: { slug: string }) {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [code, setCode] = useState("");
  const [kind, setKind] = useState<"percent" | "flat">("percent");
  const [value, setValue] = useState("10");
  const [minSubtotal, setMinSubtotal] = useState("0");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const response = await fetch(`/api/owner/features?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = await safeReadJson<{ offers?: Offer[] }>(response);
    if (!response.ok || !data?.ok) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't load offers."));
      return;
    }
    setOffers(data.offers || []);
    setError("");
  }, [slug]);

  useEffect(() => startClientPoll(load, 10000), [load]);

  async function send(body: Record<string, unknown>) {
    const response = await fetch("/api/owner/features", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
      body: JSON.stringify({ slug, ...body }),
    });
    const data = await safeReadJson<object>(response);
    if (!response.ok || !data?.ok) throw new Error(data?.error || "Could not update offers.");
    await load();
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">Coupons / offers</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Guests apply an active code at checkout. The server checks the discount.</p>
      <div className="mt-4 grid gap-2 md:grid-cols-5">
        <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="SAVE10" className="h-10 rounded-full border border-neutral-300 px-3 text-sm" />
        <select value={kind} onChange={(event) => setKind(event.target.value === "flat" ? "flat" : "percent")} className="h-10 rounded-full border border-neutral-300 px-3 text-sm">
          <option value="percent">Percent</option>
          <option value="flat">Flat ₹</option>
        </select>
        <input value={value} onChange={(event) => setValue(event.target.value)} type="number" min={1} className="h-10 rounded-full border border-neutral-300 px-3 text-sm" />
        <input value={minSubtotal} onChange={(event) => setMinSubtotal(event.target.value)} type="number" min={0} placeholder="Min bill" className="h-10 rounded-full border border-neutral-300 px-3 text-sm" />
        <button
          type="button"
          onClick={() => {
            setError("");
            void send({ action: "save_offer", code, kind, value: Number(value), minSubtotal: Number(minSubtotal), active: true }).catch((err: unknown) =>
              setError(err instanceof Error ? err.message : "Could not save offer."),
            );
          }}
          className="h-10 rounded-full bg-[#7c5cfc] px-4 text-sm font-semibold text-white"
        >
          Save offer
        </button>
      </div>
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      <ul className="mt-5 space-y-2">
        {offers.length === 0 ? <li className="text-sm text-[#8b93a7]">No offers yet.</li> : null}
        {offers.map((offer) => (
          <li key={offer.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#eceef5] px-4 py-3 text-sm">
            <span className="font-semibold">
              {offer.code} · {offer.kind === "percent" ? `${offer.value}%` : `₹${offer.value}`}
              {offer.minSubtotal ? ` · min ₹${offer.minSubtotal}` : ""}
            </span>
            <span className="flex gap-2">
              <button type="button" onClick={() => void send({ action: "toggle_offer", id: offer.id, active: !offer.active })} className="rounded-full border border-neutral-300 px-3 py-1 font-semibold">
                {offer.active ? "Turn off" : "Turn on"}
              </button>
              <button type="button" onClick={() => void send({ action: "delete_offer", id: offer.id })} className="rounded-full border border-red-200 px-3 py-1 font-semibold text-red-600">
                Delete
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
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
