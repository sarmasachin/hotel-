"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";
import { playOrderChime, unlockOrderChime } from "@/lib/order-chime";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";

type RequestRow = {
  id: string;
  roomLabel: string;
  label: string;
  note?: string;
  status: "open" | "done";
  createdAt: number;
};

function formatWhen(at: number) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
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

export function HotelRoomRequestsPanel({ slug, tone }: { slug: string; tone: "owner" | "desk" | "house" }) {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/hotel/room-requests?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = await safeReadJson<{ requests?: RequestRow[] }>(res);
    if (!res.ok || !data?.ok) {
      setError(friendlyAppError(data?.error, undefined, "Couldn't load room requests."));
      return;
    }
    setRows(data.requests || []);
    setError("");
  }, [slug]);

  useEffect(() => startClientPoll(load, 8000), [load]);

  async function markDone(id: string) {
    if (busyId) return;
    setBusyId(id);
    try {
      const response = await fetch("/api/hotel/room-requests", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, id }),
      });
      const data = await safeReadJson<{ requests?: RequestRow[] }>(response);
      if (!response.ok || !data?.ok) setError(friendlyAppError(data?.error, undefined, "Couldn't update request."));
      else setRows(data.requests || []);
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusyId("");
    }
  }

  const openCount = rows.filter((row) => row.status === "open").length;
  const pager = usePagination(rows, 10, `${slug}:${tone}`);
  const shell =
    tone === "owner" ? "ho-card p-5" : tone === "house" ? "hk-requests" : "mt-6 rounded-3xl border border-neutral-200 bg-white px-5 py-5";

  return (
    <section className={shell}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className={tone === "desk" ? "text-lg font-semibold text-neutral-900" : "text-lg font-semibold"}>Room requests</h2>
          <p className={tone === "desk" ? "mt-1 text-sm text-neutral-600" : "mt-1 text-sm text-[#8b93a7]"}>
            Housekeeping and extra service requests from guest rooms.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              unlockOrderChime();
              playOrderChime();
              window.setTimeout(() => playOrderChime(), 240);
            }}
            className={
              tone === "owner"
                ? "ho-btn-ghost ho-btn-sm"
                : "rounded-full border border-neutral-300 px-3 py-1 text-xs font-semibold"
            }
          >
            Test sound
          </button>
          <p className={tone === "desk" ? "text-xs font-semibold text-neutral-500" : "text-xs font-semibold text-[#8b93a7]"}>
            {openCount} open
          </p>
        </div>
      </div>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {rows.length === 0 ? (
        <p className={tone === "desk" ? "mt-4 text-sm text-neutral-600" : "mt-4 text-sm text-[#8b93a7]"}>No room requests yet.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {pager.paged.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#eceef5] px-3 py-3">
              <div>
                <p className="text-sm font-semibold">{row.roomLabel} · {row.label}</p>
                {row.note ? <p className="mt-1 text-xs text-[#5d6578]">Note: {row.note}</p> : null}
                <p className="text-xs text-[#8b93a7]">{formatWhen(row.createdAt)} · {row.status === "open" ? "Open" : "Done"}</p>
              </div>
              {row.status === "open" ? (
                <button
                  type="button"
                  disabled={busyId === row.id}
                  onClick={() => void markDone(row.id)}
                  className={
                    tone === "owner"
                      ? "ho-btn-ghost ho-btn-sm"
                      : tone === "house"
                        ? "hk-btn-ghost"
                        : "rounded-full border border-neutral-300 px-3 py-1 text-xs font-semibold"
                  }
                >
                  Mark done
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {rows.length > 0 ? (
        <HoPagination
          page={pager.page}
          pageSize={pager.pageSize}
          total={pager.total}
          totalPages={pager.totalPages}
          pageSizeOptions={[10, 20, 50]}
          onPage={pager.setPage}
          onPageSize={pager.setPageSize}
          itemLabel="requests"
          tone={tone === "owner" ? "owner" : "desk"}
        />
      ) : null}
    </section>
  );
}
