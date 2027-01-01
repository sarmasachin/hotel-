"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { encode } from "uqr";
import { readBrowserCookie } from "@/components/hotel/HotelOwnerDashboardParts";
import { downloadHotelRoomQrs, printHotelRoomQrsWhenReady } from "@/components/hotel/HotelOwnerQrPrint";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";
import { HoPagination, usePagination } from "@/components/hotel/HoPagination";

type TableRow = {
  id: string;
  label: string;
  active: boolean;
  qrPath: string;
};

type TablesPayload = {
  slug: string;
  hotelName: string;
  menuPath: string;
  takeawayPath: string;
  tables: TableRow[];
};

function PureQrSvg({ value, label }: { value: string; label: string }) {
  const qr = encode(value, { ecc: "M", border: 2 });
  return (
    <svg
      width={148}
      height={148}
      viewBox={`0 0 ${qr.size} ${qr.size}`}
      role="img"
      aria-label={label}
      className="mx-auto h-[148px] w-[148px] rounded-xl bg-white"
    >
      <rect width={qr.size} height={qr.size} fill="#ffffff" />
      {qr.data.flatMap((row, y) =>
        row.flatMap((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#13162b" /> : [])),
      )}
    </svg>
  );
}

export function HotelOwnerRestaurantQr({ slug, origin }: { slug: string; origin: string }) {
  const [data, setData] = useState<TablesPayload | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editingLabel, setEditingLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copiedKey, setCopiedKey] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/hotel-owner/restaurant-tables?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const json = await safeReadJson<TablesPayload>(res);
      if (!res.ok || !json?.ok || !Array.isArray(json.tables)) {
        setError(responseError(res, json, "Couldn't load restaurant tables."));
        return;
      }
      setData({
        slug: json.slug || slug,
        hotelName: json.hotelName || "Hotel",
        menuPath: json.menuPath || `/${slug}`,
        takeawayPath: json.takeawayPath || `/${slug}?takeaway=1`,
        tables: json.tables,
      });
      setError("");
    } catch (err) {
      setError(friendlyFetchError(err));
    }
  }, [slug]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function mutate(body: Record<string, unknown>, okMsg: string) {
    if (busy) return false;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/hotel-owner/restaurant-tables", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf") },
        body: JSON.stringify({ slug, ...body }),
      });
      const json = await safeReadJson<TablesPayload>(res);
      if (!res.ok || !json?.ok || !Array.isArray(json.tables)) {
        setError(responseError(res, json, "Couldn't update restaurant tables."));
        return false;
      }
      setData({
        slug: json.slug || slug,
        hotelName: json.hotelName || "Hotel",
        menuPath: json.menuPath || `/${slug}`,
        takeawayPath: json.takeawayPath || `/${slug}?takeaway=1`,
        tables: json.tables,
      });
      setNotice(okMsg);
      return true;
    } catch (err) {
      setError(friendlyFetchError(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const ok = await mutate({ action: "add", label: newLabel.trim() || undefined }, "Restaurant table added.");
    if (ok) setNewLabel("");
  }

  async function copyUrl(key: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(""), 1600);
    } catch {
      setCopiedKey("");
    }
  }

  const tables = data?.tables || [];
  const tablePager = usePagination(tables, 9, slug);
  const menuHref = `${origin}${data?.menuPath || `/${slug}`}`;
  const takeawayHref = `${origin}${data?.takeawayPath || `/${slug}?takeaway=1`}`;

  const brandName = data?.hotelName || "Hotel";

  function buildCards() {
    return tables.map((t) => ({
      roomLabel: t.label,
      roomType: "Dining table",
      roomToken: `table-${t.id}`,
      href: `${origin}${t.qrPath}`,
      hotelName: brandName,
      kicker: "TABLE ORDERING",
      scanHint: "Scan to view menu & place your order",
    }));
  }

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#13162b] via-[#1c2142] to-[#342370] p-6 text-white shadow-[0_18px_46px_rgba(19,22,43,0.16)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#ddd6fe]">
              In-house restaurant menu QR
            </span>
            <h3 className="mt-2.5 text-2xl font-bold tracking-tight">Restaurant &amp; table QR codes</h3>
            <p className="mt-1.5 text-sm text-slate-200/90">
              Guests scan any QR to open your live hotel restaurant menu (same items managed in the Menu tab) — no room check-in required.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={menuHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center rounded-xl bg-white px-4 text-xs font-bold text-[#13162b] hover:bg-slate-100"
            >
              Open live menu ↗
            </a>
            <button
              type="button"
              disabled={tables.length === 0}
              onClick={() =>
                printHotelRoomQrsWhenReady(
                  buildCards(),
                  (ok) => {
                    if (!ok) setError("Please allow pop-ups in your browser to print QR cards.");
                  },
                  false,
                  `${brandName} — Table QR Codes`,
                )
              }
              className="inline-flex h-10 items-center rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-50"
            >
              Print all tables
            </button>
            <button
              type="button"
              disabled={tables.length === 0}
              onClick={() => downloadHotelRoomQrs(buildCards(), "table-qr-codes.html", `${brandName} — Table QR Codes`)}
              className="inline-flex h-10 items-center rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-50"
            >
              Download all
            </button>
          </div>
        </div>
      </section>

      {error ? <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p> : null}
      {notice ? <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</p> : null}

      <div className="grid gap-4 md:grid-cols-2">
        {[
          { key: "main", title: "General Restaurant Menu", sub: "Guests can add items and choose their table, takeaway, or delivery", href: menuHref },
          { key: "takeaway", title: "Takeaway Menu QR", sub: "Best for parcel pickup counter & quick walk-in orders", href: takeawayHref },
        ].map((card) => (
          <article key={card.key} className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#e8ecf4] bg-white p-5 shadow-[0_8px_24px_rgba(19,22,43,0.04)] sm:flex-row">
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6d5efc]">{card.key === "main" ? "Dine-in" : "Pickup"}</p>
              <h4 className="mt-1 text-base font-bold text-[#13162b]">{card.title}</h4>
              <p className="mt-1 text-xs text-[#64748b]">{card.sub}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                <button type="button" onClick={() => void copyUrl(card.key, card.href)} className="h-9 rounded-xl bg-[#13162b] px-3.5 text-xs font-semibold text-white hover:bg-[#1f2544]">
                  {copiedKey === card.key ? "Copied!" : "Copy link"}
                </button>
                <a href={card.href} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-xl border border-[#dbe2ee] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc]">
                  Preview ↗
                </a>
              </div>
            </div>
            <div className="shrink-0 rounded-2xl bg-[#f8fafc] p-3 text-center ring-1 ring-[#e8ecf4]">
              <PureQrSvg value={card.href} label={card.title} />
              <div className="mt-2.5 border-t border-dashed border-[#dde3ef] pt-2 text-center">
                <p className="truncate text-[11px] font-bold tracking-tight text-[#13162b]">{brandName}</p>
                <div className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#eadcc2] bg-[#faf8f4] px-2 py-0.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/qormenu-mark.svg" alt="" width={14} height={14} className="h-3.5 w-3.5 rounded-[3px]" />
                  <span className="text-[9px] font-semibold text-[#4a3b24]">
                    Powered by <strong className="font-bold text-[#1a1612]">QorMenu</strong>
                  </span>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      <section className="rounded-2xl border border-[#e8ecf4] bg-white p-5 shadow-[0_8px_24px_rgba(19,22,43,0.04)]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h4 className="text-lg font-bold text-[#13162b]">Dining table QR codes ({tables.length})</h4>
            <p className="mt-0.5 text-xs text-[#64748b]">Add, rename, pause, or delete restaurant tables — QR links update automatically.</p>
          </div>
          <form onSubmit={handleAdd} className="flex w-full gap-2 sm:w-auto">
            <input
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              maxLength={40}
              placeholder="e.g. Garden 1, Rooftop 2"
              className="h-10 min-w-0 flex-1 rounded-xl border border-[#dbe2ee] bg-[#fbfcfe] px-3 text-sm outline-none focus:border-[#6d5efc] focus:bg-white sm:w-52"
            />
            <button type="submit" disabled={busy} className="h-10 shrink-0 rounded-xl bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] px-4 text-xs font-bold text-white shadow-[0_8px_18px_rgba(109,94,252,0.25)] disabled:opacity-60">
              + Add table
            </button>
          </form>
        </div>

        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tablePager.paged.map((t) => {
            const href = `${origin}${t.qrPath}`;
            const isEditing = editingId === t.id;
            return (
              <li key={t.id} className="rounded-2xl border border-[#e8ecf4] bg-[#fbfcfe] p-4">
                <div className="flex items-start justify-between gap-2">
                  {isEditing ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void mutate({ action: "rename", id: t.id, label: editingLabel }, `Renamed to ${editingLabel}.`).then((ok) => {
                          if (ok) setEditingId("");
                        });
                      }}
                      className="flex flex-1 gap-1.5"
                    >
                      <input value={editingLabel} onChange={(e) => setEditingLabel(e.target.value)} maxLength={40} className="h-8 min-w-0 flex-1 rounded-lg border border-[#c7d2fe] bg-white px-2 text-xs font-semibold" />
                      <button type="submit" disabled={busy} className="h-8 rounded-lg bg-[#6d5efc] px-2.5 text-xs font-semibold text-white">Save</button>
                    </form>
                  ) : (
                    <p className="truncate text-sm font-bold text-[#13162b]">{t.label}</p>
                  )}
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${t.active ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                    {t.active ? "Active" : "Paused"}
                  </span>
                </div>
                <div id={`hotel-qr-table-${t.id}`} className="mt-3 rounded-xl bg-white p-3 ring-1 ring-[#eef1f7]">
                  <PureQrSvg value={href} label={`Table QR for ${t.label}`} />
                  <div className="mt-3 w-full border-t border-dashed border-[#dde3ef] pt-2.5 text-center">
                    <p className="truncate text-xs font-bold tracking-tight text-[#13162b]">{brandName}</p>
                    <p className="mt-0.5 text-[10.5px] leading-snug text-[#64748b]">Scan to view menu &amp; order</p>
                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#eadcc2] bg-[#faf8f4] px-2.5 py-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/qormenu-mark.svg" alt="" width={16} height={16} className="h-4 w-4 rounded-[4px]" />
                      <span className="text-[10px] font-semibold tracking-[0.03em] text-[#4a3b24]">
                        Powered by <strong className="font-bold text-[#1a1612]">QorMenu</strong>
                      </span>
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => void copyUrl(`t-${t.id}`, href)} className="flex-1 rounded-lg border border-[#dbe2ee] bg-white py-1.5 text-[11px] font-semibold text-[#13162b] hover:bg-[#f1f5f9]">
                    {copiedKey === `t-${t.id}` ? "Copied" : "Copy link"}
                  </button>
                  <button type="button" onClick={() => { setEditingId(t.id); setEditingLabel(t.label); }} className="rounded-lg border border-[#dbe2ee] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#475569] hover:bg-[#f1f5f9]">
                    Rename
                  </button>
                  <button type="button" disabled={busy} onClick={() => void mutate({ action: "toggle", id: t.id, active: !t.active }, `${t.label} ${t.active ? "paused" : "activated"}.`)} className="rounded-lg border border-[#dbe2ee] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#475569] hover:bg-[#f1f5f9]">
                    {t.active ? "Pause" : "Enable"}
                  </button>
                  {tables.length > 1 ? (
                    <button type="button" disabled={busy} onClick={() => void mutate({ action: "delete", id: t.id }, `${t.label} removed.`)} className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50">
                      Delete
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
        <HoPagination
          page={tablePager.page}
          pageSize={tablePager.pageSize}
          total={tablePager.total}
          totalPages={tablePager.totalPages}
          pageSizeOptions={[9, 18, 36]}
          onPage={tablePager.setPage}
          onPageSize={tablePager.setPageSize}
          itemLabel="tables"
        />
      </section>
    </div>
  );
}
