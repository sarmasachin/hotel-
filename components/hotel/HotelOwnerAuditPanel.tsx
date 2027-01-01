"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { HoEmpty, HoNotice, HoPageHead, HoPill } from "@/components/hotel/HotelOwnerUi";
import { HoConfirmModal } from "@/components/hotel/HoConfirmModal";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

type AuditEntry = {
  id: string;
  at: number;
  actorEmail: string;
  actorRole: string;
  action: string;
  summary: string;
};

export function HotelOwnerAuditPanel({ slug }: { slug: string }) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [clearing, setClearing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/hotel-owner/audit?slug=${encodeURIComponent(slug)}&limit=100`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ entries?: AuditEntry[] }>(res);
      if (!res.ok || !data?.ok) {
        setError(responseError(res, data, "Couldn't load activity history right now. Please refresh."));
        setReady(true);
        return;
      }
      setEntries(data.entries || []);
      setError("");
      setReady(true);
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't load activity history right now. Please check your connection."));
      setReady(true);
    }
  }, [slug]);

  useEffect(() => startClientPoll(load, 8000), [load]);
  const pager = usePagination(entries, 10, slug);

  async function clearAudit() {
    if (clearing || entries.length === 0) return;
    setClearing(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/hotel-owner/audit?slug=${encodeURIComponent(slug)}`, {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
      });
      const data = await safeReadJson<{ removed?: number }>(res);
      if (!res.ok || !data?.ok) {
        setError(responseError(res, data, "Couldn't clear the audit log right now. Please try again."));
        return;
      }
      setEntries([]);
      setConfirmOpen(false);
      setNotice(`Audit log cleared (${Number(data.removed ?? 0)} event${Number(data.removed ?? 0) === 1 ? "" : "s"} removed).`);
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't clear the audit log right now. Please check your connection."));
    } finally {
      setClearing(false);
    }
  }

  if (!ready) return <div className="min-h-40" />;

  return (
    <div className="space-y-4">
      <HoPageHead
        eyebrow="Activity"
        title="Audit log"
        detail="Who changed stays, bills, staff, and control settings. Guests verify check-in using their booking email or mobile."
        meta={entries.length === 0 ? "No events yet" : `${entries.length} recent event${entries.length === 1 ? "" : "s"}`}
        actions={
          <button
            type="button"
            disabled={clearing || entries.length === 0}
            onClick={() => setConfirmOpen(true)}
            className="ho-btn-danger disabled:opacity-50"
          >
            {clearing ? "Clearing…" : "Clear audit"}
          </button>
        }
      />

      <HoConfirmModal
        open={confirmOpen}
        title="Clear audit log?"
        detail={`This will permanently remove all ${entries.length} audit log event${entries.length === 1 ? "" : "s"} for this property.`}
        warning="This action cannot be undone. Future activity will start fresh from a clean log."
        confirmLabel="Clear audit log"
        tone="danger"
        busy={clearing}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void clearAudit()}
      />

      {error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {notice ? <HoNotice tone="ok">{notice}</HoNotice> : null}

      {entries.length === 0 ? (
        <HoEmpty title="No audit events yet" detail="Check in a guest, settle a bill, or update staff to start the log." />
      ) : (
        <section className="ho-card p-5">
          <ul className="space-y-3 lg:hidden">
            {pager.paged.map((entry) => (
              <li key={entry.id} className="rounded-xl border border-[#eceef5] px-3 py-3">
                <p className="text-xs text-[#8b93a7]">{formatWhen(entry.at)}</p>
                <p className="mt-1 font-semibold">{entry.summary}</p>
                <p className="mt-1 break-all text-sm text-[#5d6578]">{entry.actorEmail}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <HoPill tone="neutral">{roleLabel(entry.actorRole)}</HoPill>
                  <HoPill tone="brand">{actionLabel(entry.action)}</HoPill>
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto lg:block">
            <table className="ho-table min-w-[760px]">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Event</th>
                  <th>Staff</th>
                  <th>Role</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pager.paged.map((entry) => (
                  <tr key={entry.id}>
                    <td className="whitespace-nowrap text-[#8b93a7]">{formatWhen(entry.at)}</td>
                    <td className="font-semibold">{entry.summary}</td>
                    <td className="text-[#5d6578]">{entry.actorEmail}</td>
                    <td>
                      <HoPill tone="neutral">{roleLabel(entry.actorRole)}</HoPill>
                    </td>
                    <td>
                      <HoPill tone="brand">{actionLabel(entry.action)}</HoPill>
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
            itemLabel="events"
          />
        </section>
      )}
    </div>
  );
}

function roleLabel(role: string) {
  if (role === "owner") return "Owner";
  if (role === "reception") return "Front desk";
  if (role === "kitchen") return "Room service";
  if (role === "housekeeping") return "Housekeeping";
  return role;
}

function actionLabel(action: string) {
  const labels: Record<string, string> = {
    "folio.set_rate": "Room rate updated",
    "folio.set_advance": "Advance updated",
    "folio.add_extra": "Extra added",
    "folio.remove_extra": "Extra removed",
    "folio.settle": "Bill settled",
    "folio.download_bill": "Bill downloaded",
    "folio.send_bill": "Bill sent",
    "stay.set_housekeeping": "Housekeeping updated",
    "stay.revoke_unlocks": "Unlocks revoked",
    "stay.check_out": "Checked out",
    "stay.update_guest": "Guest contact updated",
    "stay.add_guest": "Guest added",
    "stay.update_party_guest": "Stay guest updated",
    "stay.delete_guest": "Stay guest removed",
    "stay.check_in": "Checked in",
    "stay.extend": "Stay extended",
    "staff.create": "Staff created",
    "staff.update": "Staff updated",
    "staff.delete": "Staff deleted",
    "staff.disable": "Staff disabled",
    "staff.enable": "Staff enabled",
    "staff.reset_password": "Password reset",
    "settings.update": "Control settings updated",
    "booking.create": "Room booked",
    "booking.update": "Booking updated",
    "booking.confirm": "Booking confirmed",
    "booking.check_in": "Checked in from booking",
    "booking.cancel": "Booking cancelled",
    "room.qr_pause": "Room QR paused",
    "room.qr_enable": "Room QR enabled",
    "restaurant.bill_sent": "Dining bill sent",
    "restaurant.order_paid": "Dining order paid",
    "restaurant.claim_rejected": "UPI claim rejected",
    "restaurant.request_done": "Table request closed",
    "hotel.create": "Hotel created",
    "hotel.switch": "Hotel switched",
    "hotel.delete": "Hotel deleted",
  };
  return labels[action] || action;
}

function formatWhen(at: number) {
  if (!Number.isFinite(at)) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(at));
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
