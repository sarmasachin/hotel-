"use client";

import { useCallback, useEffect, useState } from "react";
import { startClientPoll } from "@/lib/client-poll";
import { HoEmpty, HoNotice, HoPageHead, HoPill } from "@/components/hotel/HotelOwnerUi";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

type FeedbackRow = {
  id: string;
  roomLabel: string;
  rating: number;
  comment: string;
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

export function HotelOwnerFeedbackPanel({ slug }: { slug: string }) {
  const [rows, setRows] = useState<FeedbackRow[]>([]);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/hotel-owner/feedback?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await safeReadJson<{ feedback?: FeedbackRow[] }>(res);
      if (!res.ok || !data?.ok) {
        setError(responseError(res, data, "Couldn't load guest feedback right now. Please refresh."));
        setReady(true);
        return;
      }
      setRows(data.feedback || []);
      setError("");
      setReady(true);
    } catch (err) {
      setError(friendlyFetchError(err, "Couldn't load guest feedback right now. Please check your connection."));
      setReady(true);
    }
  }, [slug]);

  useEffect(() => startClientPoll(load, 8000), [load]);
  const pager = usePagination(rows, 8, slug);

  if (!ready) return <div className="min-h-40" />;

  return (
    <div className="space-y-4">
      <HoPageHead
        eyebrow="Guests"
        title="Guest feedback"
        detail="Ratings and comments sent from the room QR after check-in."
        meta={rows.length === 0 ? "No feedback yet" : `${rows.length} recent`}
      />
      {error ? <HoNotice tone="error">{error}</HoNotice> : null}
      {rows.length === 0 ? (
        <HoEmpty title="No feedback yet" detail="Guest ratings from the room page will show here." />
      ) : (
        <section className="ho-card p-5">
          <ul className="space-y-3">
            {pager.paged.map((row) => (
              <li key={row.id} className="rounded-xl border border-[#eceef5] px-3 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{row.roomLabel}</p>
                  <HoPill tone="brand">{row.rating} / 5</HoPill>
                </div>
                <p className="mt-1 text-xs text-[#8b93a7]">{formatWhen(row.createdAt)}</p>
                <p className="mt-2 text-sm text-[#5d6578]">{row.comment || "No comment"}</p>
              </li>
            ))}
          </ul>
          <HoPagination
            page={pager.page}
            pageSize={pager.pageSize}
            total={pager.total}
            totalPages={pager.totalPages}
            pageSizeOptions={[8, 16, 32]}
            onPage={pager.setPage}
            onPageSize={pager.setPageSize}
            itemLabel="reviews"
          />
        </section>
      )}
    </div>
  );
}
