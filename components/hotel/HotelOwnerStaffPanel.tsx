"use client";

import { useCallback, useEffect, useState } from "react";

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
    const res = await fetch(`/api/hotel-owner/staff?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = (await res.json()) as { ok?: boolean; error?: string; staff?: StaffRow[] };
    if (!res.ok || !data.ok || !data.staff) {
      setError(data.error || "Could not load staff.");
      return;
    }
    setStaff(data.staff);
    setError("");
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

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
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        staff?: StaffRow;
        password?: string;
        email?: string;
      };
      if (!response.ok || !data.ok) {
        setError(data.error || "Could not update staff.");
        return null;
      }
      return data;
    } catch {
      setError("Network error. Try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ha-surface px-5 py-5 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="ha-display text-2xl tracking-tight">Staff accounts</h2>
          <p className="mt-1 text-sm text-[color:var(--ha-muted)]">
            Create Front desk / Room service logins. Disable or reset password anytime.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="h-11 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white"
        >
          {showAdd ? "Close" : "Add staff"}
        </button>
      </div>

      {showAdd ? (
        <form
          className="mt-4 grid gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-4 sm:grid-cols-2"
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
          <label className="block text-xs font-medium text-neutral-700">
            Name
            <input
              name="name"
              required
              minLength={2}
              className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-medium text-neutral-700">
            Email
            <input
              name="email"
              type="email"
              required
              className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-medium text-neutral-700 sm:col-span-2">
            Role
            <select
              name="role"
              required
              defaultValue="reception"
              className="mt-1 h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm"
            >
              <option value="reception">Front desk</option>
              <option value="kitchen">Room service</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={busy}
            className="h-11 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2 sm:w-fit"
          >
            {busy ? "Saving…" : "Create login"}
          </button>
        </form>
      ) : null}

      {error ? (
        <p className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {notice}
          {revealedPassword ? (
            <span className="mt-2 block font-mono text-xs">Password: {revealedPassword}</span>
          ) : null}
        </p>
      ) : null}

      <ul className="mt-4 divide-y divide-neutral-100">
        {staff.map((entry) => (
          <li key={entry.email} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-semibold">{entry.name}</p>
              <p className="text-sm text-neutral-600">
                {entry.email} · {roleLabel(entry.role)}
                {entry.disabled ? " · Disabled" : ""}
              </p>
            </div>
            {entry.isOwner ? (
              <span className="text-xs font-semibold text-neutral-500">Owner</span>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void (async () => {
                      const result = await post({
                        action: "disable",
                        email: entry.email,
                        disabled: !entry.disabled,
                      });
                      if (!result?.staff) return;
                      setStaff((current) =>
                        current.map((row) => (row.email === result.staff!.email ? result.staff! : row)),
                      );
                      setNotice(
                        result.staff.disabled
                          ? `${result.staff.name} disabled.`
                          : `${result.staff.name} enabled.`,
                      );
                    })()
                  }
                  className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
                >
                  {entry.disabled ? "Enable" : "Disable"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void (async () => {
                      if (!window.confirm(`Reset password for ${entry.name}?`)) return;
                      const result = await post({ action: "reset_password", email: entry.email });
                      if (!result?.password) return;
                      setRevealedPassword(result.password);
                      setNotice(`Password reset for ${entry.email}. Copy it now.`);
                    })()
                  }
                  className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-60"
                >
                  Reset password
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function roleLabel(role: string) {
  if (role === "reception") return "Front desk";
  if (role === "kitchen") return "Room service";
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
