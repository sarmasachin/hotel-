"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { HoNotice, HoPill } from "@/components/hotel/HotelOwnerUi";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

type StaffRow = {
  email: string;
  name: string;
  role: string;
  disabled: boolean;
  isOwner: boolean;
};

export function HotelOwnerStaffPanel({ slug }: { slug: string }) {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [revealedPassword, setRevealedPassword] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/hotel-owner/staff?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ staff?: StaffRow[] }>(res);
      if (!res.ok || !data?.ok || !data.staff) {
        setError(responseError(res, data, "Couldn't load staff accounts right now. Please refresh."));
        return;
      }
      setStaff(data.staff);
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't load staff accounts right now. Please check your connection."));
    }
  }, [slug]);

  useEffect(() => startClientPoll(load), [load]);

  async function toggleStaff(entry: StaffRow) {
    const result = await post({
      action: "disable",
      email: entry.email,
      disabled: !entry.disabled,
    });
    if (!result?.staff) return;
    setStaff((current) =>
      current.map((row) => (row.email === result.staff!.email ? result.staff! : row)),
    );
    setNotice(result.staff.disabled ? `${result.staff.name} disabled.` : `${result.staff.name} enabled.`);
  }

  async function resetStaff(entry: StaffRow) {
    if (!window.confirm(`Reset password for ${entry.name}?`)) return;
    const result = await post({ action: "reset_password", email: entry.email });
    if (!result?.password) return;
    setRevealedPassword(result.password);
    setNotice(`Password reset for ${entry.email}. Copy it now.`);
  }

  async function post(body: Record<string, unknown>) {
    if (busy) return null;
    setBusy(true);
    setError("");
    setNotice("");
    setRevealedPassword("");
    try {
      const response = await fetch("/api/hotel-owner/staff", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, ...body }),
      });
      const data = await safeReadJson<{
        staff?: StaffRow;
        password?: string;
        email?: string;
      }>(response);
      if (!response.ok || !data?.ok) {
        setError(responseError(response, data, "Couldn't update this staff account. Please try again."));
        return null;
      }
      return data;
    } catch (err) {
      setError(friendlyFetchError(err));
      return null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ho-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="ho-eyebrow">Team</p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">Staff accounts</h2>
          <p className="mt-1 text-sm text-[#8b93a7]">
            Create Front desk, Room service, or Housekeeping logins. Disable or reset password anytime.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="ho-btn"
        >
          {showAdd ? "Close" : "Add staff"}
        </button>
      </div>

      {showAdd ? (
        <form
          className="mt-4 grid gap-3 rounded-2xl border border-[#eceef5] bg-[#f4f6fb] px-4 py-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void (async () => {
              const result = await post({
                action: "create",
                name: String(data.get("name") || ""),
                email: String(data.get("email") || ""),
                role: String(data.get("role") || ""),
              });
              if (!result?.staff) return;
              setStaff((current) => [...current, result.staff!]);
              if (result.password) {
                setRevealedPassword(result.password);
                setNotice(`Created ${result.staff.name}. Copy the password now.`);
              }
              setShowAdd(false);
              event.currentTarget.reset();
            })();
          }}
        >
          <label className="block text-xs font-medium text-[#5d6578]">
            Name
            <input
              name="name"
              required
              minLength={2}
              className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-medium text-[#5d6578]">
            Email
            <input
              name="email"
              type="email"
              required
              className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-medium text-[#5d6578] sm:col-span-2">
            Role
            <select
              name="role"
              required
              defaultValue="reception"
              className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm"
            >
              <option value="reception">Front desk</option>
              <option value="kitchen">Room service</option>
              <option value="housekeeping">Housekeeping</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={busy}
            className="ho-btn sm:col-span-2 sm:w-fit"
          >
            {busy ? "Saving…" : "Create login"}
          </button>
        </form>
      ) : null}

      {error ? (
        <div className="mt-3">
          <HoNotice tone="error">{error}</HoNotice>
        </div>
      ) : null}
      {notice ? (
        <div className="mt-3">
          <HoNotice tone="ok">
            {notice}
            {revealedPassword ? <span className="mt-2 block font-mono text-xs">Password: {revealedPassword}</span> : null}
          </HoNotice>
        </div>
      ) : null}

      <ul className="mt-4 space-y-3 lg:hidden">
        {staff.map((entry) => (
          <li key={entry.email} className="rounded-xl border border-[#eceef5] px-3 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{entry.name}</p>
                <p className="mt-1 break-all text-xs text-[#5d6578]">{entry.email}</p>
              </div>
              <HoPill tone={entry.disabled ? "bad" : "ok"}>{entry.disabled ? "Disabled" : "Active"}</HoPill>
            </div>
            <p className="mt-2 text-sm text-[#5d6578]">{roleLabel(entry.role)}</p>
            {entry.isOwner ? (
              <p className="mt-3 text-xs font-semibold text-[#5d6578]">Owner</p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => void toggleStaff(entry)} className="ho-btn-ghost ho-btn-sm">
                  {entry.disabled ? "Enable" : "Disable"}
                </button>
                <button type="button" disabled={busy} onClick={() => void resetStaff(entry)} className="ho-btn-ghost ho-btn-sm">
                  Reset password
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-4 hidden overflow-x-auto lg:block">
        <table className="ho-table min-w-[720px]">
          <thead>
            <tr>
              <th>Name</th>
              <th>Login</th>
              <th>Role</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((entry) => (
              <tr key={entry.email}>
                <td className="font-semibold">{entry.name}</td>
                <td className="text-[#5d6578]">{entry.email}</td>
                <td>{roleLabel(entry.role)}</td>
                <td>
                  <HoPill tone={entry.disabled ? "bad" : "ok"}>{entry.disabled ? "Disabled" : "Active"}</HoPill>
                </td>
                <td>
                  {entry.isOwner ? (
                    <HoPill tone="brand">Owner</HoPill>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={busy} onClick={() => void toggleStaff(entry)} className="ho-btn-ghost ho-btn-sm">
                        {entry.disabled ? "Enable" : "Disable"}
                      </button>
                      <button type="button" disabled={busy} onClick={() => void resetStaff(entry)} className="ho-btn-ghost ho-btn-sm">
                        Reset password
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function roleLabel(role: string) {
  if (role === "reception") return "Front desk";
  if (role === "kitchen") return "Room service";
  if (role === "housekeeping") return "Housekeeping";
  if (role === "owner") return "Owner";
  return role;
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
