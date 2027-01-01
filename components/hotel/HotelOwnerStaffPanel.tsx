"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { HoNotice, HoPill } from "@/components/hotel/HotelOwnerUi";
import { HoConfirmModal } from "@/components/hotel/HoConfirmModal";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import {
  StaffAddForm,
  StaffEditForm,
  staffRoleLabel as roleLabel,
  type StaffEditDraft as EditDraft,
  type StaffRow,
} from "@/components/hotel/HotelOwnerStaffForms";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

export function HotelOwnerStaffPanel({ slug }: { slug: string }) {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [confirmState, setConfirmState] = useState<
    | { kind: "delete"; entry: StaffRow }
    | { kind: "reset"; entry: StaffRow }
    | null
  >(null);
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
  const pager = usePagination(staff, 10, slug);

  function openEdit(entry: StaffRow) {
    setShowAdd(false);
    setError("");
    setNotice("");
    setRevealedPassword("");
    setEditDraft({
      currentEmail: entry.email,
      name: entry.name,
      email: entry.email,
      role: entry.role,
    });
  }

  async function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editDraft) return;
    const result = await post({
      action: "update",
      currentEmail: editDraft.currentEmail,
      name: editDraft.name,
      email: editDraft.email,
      role: editDraft.role,
    });
    if (!result?.staff) return;
    const prev = result.previousEmail || editDraft.currentEmail;
    setStaff((current) =>
      current.map((row) => (row.email === prev ? result.staff! : row)),
    );
    setEditDraft(null);
    setNotice(`Updated ${result.staff.name} (${result.staff.email}).`);
  }

  async function deleteStaff(entry: StaffRow) {
    const result = await post({
      action: "delete",
      email: entry.email,
    });
    if (!result?.email) {
      setConfirmState(null);
      return;
    }
    setStaff((current) => current.filter((row) => row.email !== result.email));
    if (editDraft?.currentEmail === result.email) setEditDraft(null);
    setConfirmState(null);
    setNotice(`Deleted ${entry.name} (${result.email}).`);
  }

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
    const result = await post({ action: "reset_password", email: entry.email });
    if (!result?.password) {
      setConfirmState(null);
      return;
    }
    setConfirmState(null);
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
        previousEmail?: string;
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
            Create Front desk, Room service, or Housekeeping logins. Edit, disable, reset password, or delete anytime.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditDraft(null);
            setShowAdd((v) => !v);
          }}
          className="ho-btn"
        >
          {showAdd ? "Close" : "Add staff"}
        </button>
      </div>

      {showAdd ? (
        <StaffAddForm
          busy={busy}
          onSubmit={(payload, form) => {
            void (async () => {
              const result = await post({ action: "create", ...payload });
              if (!result?.staff) return;
              setStaff((current) => [...current, result.staff!]);
              if (result.password) {
                setRevealedPassword(result.password);
                setNotice(`Created ${result.staff.name}. Copy the password now.`);
              }
              setShowAdd(false);
              form.reset();
            })();
          }}
        />
      ) : null}

      {editDraft ? (
        <StaffEditForm
          draft={editDraft}
          busy={busy}
          onChange={setEditDraft}
          onCancel={() => setEditDraft(null)}
          onSubmit={(event) => void saveEdit(event)}
        />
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
        {pager.paged.map((entry) => (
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
                <button type="button" disabled={busy} onClick={() => openEdit(entry)} className="ho-btn-ghost ho-btn-sm">
                  Edit
                </button>
                <button type="button" disabled={busy} onClick={() => void toggleStaff(entry)} className="ho-btn-ghost ho-btn-sm">
                  {entry.disabled ? "Enable" : "Disable"}
                </button>
                <button type="button" disabled={busy} onClick={() => setConfirmState({ kind: "reset", entry })} className="ho-btn-ghost ho-btn-sm">
                  Reset password
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmState({ kind: "delete", entry })}
                  className="inline-flex items-center rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                >
                  Delete
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-4 hidden overflow-x-auto lg:block">
        <table className="ho-table min-w-[880px]">
          <thead>
            <tr>
              <th>Name</th>
              <th>Login</th>
              <th>Role</th>
              <th>Status</th>
              <th className="whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody>
            {pager.paged.map((entry) => (
              <tr key={entry.email}>
                <td className="font-semibold">{entry.name}</td>
                <td className="text-[#5d6578]">{entry.email}</td>
                <td className="whitespace-nowrap">{roleLabel(entry.role)}</td>
                <td className="whitespace-nowrap">
                  <HoPill tone={entry.disabled ? "bad" : "ok"}>{entry.disabled ? "Disabled" : "Active"}</HoPill>
                </td>
                <td className="whitespace-nowrap">
                  {entry.isOwner ? (
                    <HoPill tone="brand">Owner</HoPill>
                  ) : (
                    <div className="flex flex-nowrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openEdit(entry)}
                        className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border border-[#dbe2ee] bg-white px-3 text-xs font-semibold text-[#13162b] hover:bg-[#f4f6fb] disabled:opacity-60"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void toggleStaff(entry)}
                        className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border border-[#dbe2ee] bg-white px-3 text-xs font-semibold text-[#475569] hover:bg-[#f4f6fb] disabled:opacity-60"
                      >
                        {entry.disabled ? "Enable" : "Disable"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmState({ kind: "reset", entry })}
                        className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border border-[#dbe2ee] bg-white px-3 text-xs font-semibold text-[#475569] hover:bg-[#f4f6fb] disabled:opacity-60"
                      >
                        Reset password
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmState({ kind: "delete", entry })}
                        className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border border-red-200 bg-white px-3 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <HoPagination
        page={pager.page}
        pageSize={pager.pageSize}
        total={pager.total}
        totalPages={pager.totalPages}
        pageSizeOptions={[10, 20, 50]}
        onPage={pager.setPage}
        onPageSize={pager.setPageSize}
        itemLabel="staff"
      />
      <HoConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.kind === "delete" ? "Delete staff account?" : "Reset staff password?"}
        detail={
          confirmState?.kind === "delete"
            ? `Remove "${confirmState.entry.name}" (${confirmState.entry.email}) permanently from your hotel staff.`
            : confirmState
              ? `Generate a new password for "${confirmState.entry.name}" (${confirmState.entry.email}).`
              : ""
        }
        warning={
          confirmState?.kind === "delete"
            ? "They will be signed out immediately and cannot log in again."
            : "Their current session will be signed out. Copy the new password once it appears."
        }
        confirmLabel={confirmState?.kind === "delete" ? "Delete account" : "Reset password"}
        tone={confirmState?.kind === "delete" ? "danger" : "warn"}
        busy={busy}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          if (!confirmState) return;
          if (confirmState.kind === "delete") void deleteStaff(confirmState.entry);
          else void resetStaff(confirmState.entry);
        }}
      />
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
