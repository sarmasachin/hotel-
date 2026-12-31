"use client";

import { useState } from "react";
import { readBrowserCookie } from "@/components/reception/reception-ui";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

type MergeTable = { id: string; label: string };
type OpenMerge = { id: string; tables: string[]; label: string };

export function StaffTableMerge({
  slug,
  tables,
  merges,
  onChanged,
}: {
  slug: string;
  tables: MergeTable[];
  merges: OpenMerge[];
  onChanged: () => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function toggle(id: string) {
    setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function run(action: "merge" | "unmerge", mergeId?: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/reception/merge", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify(action === "merge" ? { slug, action, tables: picked } : { slug, action, mergeId }),
      });
      const data = await safeReadJson<object>(response);
      if (!response.ok || !data?.ok) {
        setError(friendlyAppError(data?.error, undefined, "Couldn't update merged tables."));
        return;
      }
      setPicked([]);
      onChanged();
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#eceef5] bg-white p-4">
      <h2 className="text-base font-semibold">Merge tables</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Join unpaid table bills into one running bill. Settle any merged table to close the bill.</p>
      {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {tables.map((table) => {
          const selected = picked.includes(table.id);
          return (
            <button
              key={table.id}
              type="button"
              onClick={() => toggle(table.id)}
              className={`rounded-full border px-3 py-2 text-sm font-semibold ${selected ? "border-[#7c5cfc] bg-[#f4f1ff] text-[#7c5cfc]" : "border-[#eceef5] text-[#1f2430]"}`}
            >
              {table.label}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        disabled={busy || picked.length < 2}
        onClick={() => void run("merge")}
        className="mt-3 rounded-full bg-[#7c5cfc] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {busy ? "Saving…" : "Merge selected tables"}
      </button>
      {merges.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {merges.map((merge) => (
            <li key={merge.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#f8f9fc] px-3 py-2 text-sm">
              <span className="font-semibold">{merge.label}</span>
              <button type="button" disabled={busy} onClick={() => void run("unmerge", merge.id)} className="font-semibold text-[#7c5cfc]">
                Unmerge
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
