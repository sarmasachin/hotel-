"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { friendlyAppError, safeReadJson } from "@/lib/app-error";

type StaffRow = { email: string; name: string; role: string; disabled: boolean; isOwner: boolean };

export function OwnerStaffManage({
  slug,
  onKitchen,
  onCashier,
}: {
  slug: string;
  onKitchen: () => void;
  onCashier: () => void;
}) {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("kitchen");
  const [passwordNote, setPasswordNote] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const response = await fetch(`/api/owner/staff?slug=${encodeURIComponent(slug)}`, { cache: "no-store", credentials: "same-origin" });
    const data = await safeReadJson<{ staff?: StaffRow[] }>(response);
    if (!response.ok || !data?.ok) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't load staff."));
      return;
    }
    setStaff(data.staff || []);
    setError("");
  }, [slug]);

  useEffect(() => startClientPoll(load), [load]);

  async function addStaff() {
    setError("");
    setPasswordNote("");
    const response = await fetch("/api/owner/staff", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
      body: JSON.stringify({ slug, name, email, role }),
    });
    const data = await safeReadJson<{ password?: string; staff?: StaffRow }>(response);
    if (!response.ok || !data?.ok) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't add staff."));
      return;
    }
    setPasswordNote(`${data.staff?.email} password: ${data.password}`);
    setName("");
    setEmail("");
    void load();
  }

  async function setDisabled(row: StaffRow, disabled: boolean) {
    const response = await fetch("/api/owner/staff", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
      body: JSON.stringify({ slug, email: row.email, disabled }),
    });
    const data = await safeReadJson<{ staff?: StaffRow[] }>(response);
    if (!response.ok || !data?.ok) setError(friendlyAppError(data?.error, undefined, "Couldn't update staff."));
    else setStaff(data.staff || []);
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">Staff</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Add kitchen, cashier, or waiter logins. Owner can still open both boards here.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={onKitchen} className="rounded-2xl border border-[#eceef5] px-4 py-4 text-left">
          <p className="font-semibold">Kitchen</p>
          <p className="mt-1 text-sm text-[#8b93a7]">Open kitchen inside this dashboard</p>
        </button>
        <button type="button" onClick={onCashier} className="rounded-2xl border border-[#eceef5] px-4 py-4 text-left">
          <p className="font-semibold">Cashier</p>
          <p className="mt-1 text-sm text-[#8b93a7]">Open billing inside this dashboard</p>
        </button>
      </div>
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
      {passwordNote ? <p className="mt-3 text-sm font-semibold text-emerald-700">{passwordNote}</p> : null}
      <div className="mt-4 grid gap-2 md:grid-cols-4">
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" className="h-10 rounded-full border border-neutral-300 px-3 text-sm" />
        <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email" className="h-10 rounded-full border border-neutral-300 px-3 text-sm" />
        <select value={role} onChange={(event) => setRole(event.target.value)} className="h-10 rounded-full border border-neutral-300 px-3 text-sm">
          <option value="kitchen">Kitchen</option>
          <option value="reception">Cashier</option>
          <option value="waiter">Waiter</option>
        </select>
        <button type="button" onClick={() => void addStaff()} className="h-10 rounded-full bg-[#7c5cfc] px-4 text-sm font-semibold text-white">Add staff</button>
      </div>
      <ul className="mt-4 divide-y divide-[#f0f2f7]">
        {staff.map((row) => (
          <li key={row.email} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
            <span>{row.name} · {row.email} · {row.role}{row.disabled ? " · disabled" : ""}</span>
            {row.isOwner ? null : (
              <button type="button" onClick={() => void setDisabled(row, !row.disabled)} className="rounded-full border border-neutral-300 px-3 py-1.5 font-semibold">
                {row.disabled ? "Enable" : "Disable"}
              </button>
            )}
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
