"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { frontDeskHref, hotelOwnerHref, loginHref } from "@/lib/paths";
import { formatHotelRupee } from "@/lib/demo-hotel";
import type { StayGuest } from "@/lib/demo-hotel";
import type { StayFolioPublic } from "@/lib/hotel-folio";

type Payload = {
  hotel: {
    slug: string;
    name: string;
    phone: string;
    address: string;
    reception: string;
  };
  guest: {
    name: string;
    phone: string;
    email: string;
    nameMasked: string;
    emailMasked: string;
  };
  party: StayGuest[];
  room: {
    room: string;
    roomLabel: string;
    roomType: string;
    roomToken: string;
    stayId: string;
    housekeeping: string;
    checkInAt: string;
    checkOutAt: string;
  };
  stayPhase: string;
  folio: StayFolioPublic;
  canSend: boolean;
  canDownload: boolean;
  sendBlockedReason: string | null;
  downloadName: string;
};

export function GuestBillPage({ slug, token }: { slug: string; token: string }) {
  const [ready, setReady] = useState(false);
  const [role, setRole] = useState("");
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const sessionRes = await fetch("/api/staff/session", { cache: "no-store", credentials: "same-origin" });
    const session = (await sessionRes.json()) as {
      ok?: boolean;
      user?: { role?: string; slug?: string };
    };
    if (!sessionRes.ok || !session.user) {
      window.location.href = loginHref();
      return;
    }
    if (session.user.slug !== slug) {
      setError("Wrong hotel session.");
      setReady(true);
      return;
    }
    setRole(session.user.role || "");

    const res = await fetch(
      `/api/front-desk/guest-bill?slug=${encodeURIComponent(slug)}&token=${encodeURIComponent(token)}`,
      { cache: "no-store", credentials: "same-origin" },
    );
    const json = (await res.json()) as Payload & { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setError(json.error || "Could not load guest bill.");
      setData(null);
      setReady(true);
      return;
    }
    setData(json);
    setError("");
    setReady(true);
  }, [slug, token]);

  useEffect(() => {
    void load();
  }, [load]);

  const groups = useMemo(() => {
    const folio = data?.folio;
    if (!folio) return { room: [], food: [], extra: [] };
    return {
      room: folio.lines.filter((line) => line.kind === "room"),
      food: folio.lines.filter((line) => line.kind === "room_service"),
      extra: folio.lines.filter((line) => line.kind === "extra"),
    };
  }, [data]);

  async function sendBill() {
    if (!data || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/front-desk/guest-bill", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({ slug, token, action: "send" }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        mailed?: boolean;
        emailedTo?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error || "Could not send bill.");
        return;
      }
      setNotice(
        json.mailed
          ? `Bill sent to ${json.emailedTo}.`
          : `Bill queued for ${json.emailedTo} (Gmail not configured — logged on server).`,
      );
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function fetchBillHtml() {
    const res = await fetch(
      `/api/front-desk/guest-bill?slug=${encodeURIComponent(slug)}&token=${encodeURIComponent(
        token,
      )}&format=download`,
      { credentials: "same-origin", cache: "no-store" },
    );
    if (!res.ok) {
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(json?.error || "Could not load bill document.");
    }
    const html = await res.text();
    const name =
      data?.downloadName ||
      res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ||
      "stay-invoice.html";
    return { html, name };
  }

  async function downloadBill() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { html, name } = await fetchBillHtml();
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice("Invoice downloaded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function printBillPdf() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { html } = await fetchBillHtml();
      const win = window.open("", "_blank", "noopener,noreferrer,width=900,height=1100");
      if (!win) {
        setError("Allow pop-ups to print / save PDF.");
        return;
      }
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      window.setTimeout(() => {
        try {
          win.print();
        } catch {
          /* user can print manually */
        }
      }, 350);
      setNotice("Print dialog opened — choose Save as PDF for the guest copy.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <div className="hotel-admin" />;

  const backHref = role === "owner" ? hotelOwnerHref(slug) : frontDeskHref(slug);

  return (
    <div className="hotel-admin">
      <div className="ha-shell max-w-4xl">
        <header className="ha-hero hotel-fade-up px-5 py-6 sm:px-7">
          <div className="relative z-[1] flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-[color:var(--ha-accent)]">
                {data?.hotel.name || "Guest bill"}
              </p>
              <h1 className="ha-display mt-2 text-[2rem] leading-[1.05] tracking-tight sm:text-[2.4rem]">
                {data?.room.roomLabel || "Room"}
              </h1>
              <p className="mt-2 text-sm text-[color:var(--ha-muted)]">
                {data ? `${data.guest.name} · ${phaseLabel(data.stayPhase)}` : "Guest stay bill"}
              </p>
            </div>
            <Link href={backHref} className="ha-btn shrink-0">
              Back
            </Link>
          </div>
        </header>

        {error ? (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            {notice}
          </p>
        ) : null}

        {!data ? null : (
          <div className="mt-6 grid gap-5 lg:grid-cols-[1.05fr_0.95fr] hotel-fade-up-delay-1">
            <div className="space-y-5">
              <section className="ha-surface px-5 py-5 sm:px-6">
                <h2 className="ha-display text-2xl tracking-tight">Guest</h2>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Item label="Name" value={data.guest.name} />
                  <Item label="Mobile" value={data.guest.phone || "—"} />
                  <Item label="Email" value={data.guest.email || "—"} />
                  <Item label="Stay phase" value={phaseLabel(data.stayPhase)} />
                </dl>
                {data.party.length > 0 ? (
                  <div className="mt-5 border-t border-[color:var(--ha-line)] pt-4">
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[color:var(--ha-muted)]">
                      Party
                    </p>
                    <ul className="mt-2 space-y-1.5 text-sm">
                      {data.party.map((guest) => (
                        <li key={guest.id} className="text-[color:var(--ha-ink)]">
                          {guest.name} · {guest.age} · {guest.kind === "child" ? "Child" : "Adult"}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </section>

              <section className="ha-surface px-5 py-5 sm:px-6">
                <h2 className="ha-display text-2xl tracking-tight">Stay</h2>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Item label="Room" value={`${data.room.roomLabel} · ${data.room.roomType}`} />
                  <Item label="Stay ID" value={data.room.stayId} />
                  <Item label="Check-in" value={formatWhen(data.room.checkInAt)} />
                  <Item label="Check-out" value={formatWhen(data.room.checkOutAt)} />
                  <Item label="Housekeeping" value={data.room.housekeeping} />
                  <Item
                    label="Bill status"
                    value={
                      data.folio.billId
                        ? `${data.folio.billId}${data.folio.settledMethod ? ` · ${data.folio.settledMethod}` : ""}`
                        : "Draft / open"
                    }
                  />
                </dl>
              </section>
            </div>

            <div className="space-y-5">
              <section className="ha-surface px-5 py-5 sm:px-6">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="ha-display text-2xl tracking-tight">Bill</h2>
                    <p className="mt-1 text-sm text-[color:var(--ha-muted)]">
                      Room + food + extras · GST {data.folio.taxPercent}%
                    </p>
                  </div>
                  <p className="ha-display text-2xl tabular-nums tracking-tight">
                    {data.folio.grandTotalLabel}
                  </p>
                </div>

                <BillGroup title="Room" lines={groups.room} empty="No room charge" />
                <BillGroup
                  title="Food / room service"
                  lines={groups.food}
                  empty="No food orders on this stay yet"
                />
                <BillGroup title="Extras" lines={groups.extra} empty="No extras" hideIfEmpty />

                <div className="mt-5 space-y-2 border-t border-[color:var(--ha-line)] pt-4 text-sm">
                  <Row label="Room charge" value={formatHotelRupee(data.folio.roomCharge)} />
                  <Row label="Food total" value={formatHotelRupee(data.folio.roomServiceTotal)} />
                  <Row label="Extras" value={formatHotelRupee(data.folio.extrasTotal)} />
                  <Row label="Subtotal" value={formatHotelRupee(data.folio.subtotal)} />
                  <Row label={`GST ${data.folio.taxPercent}%`} value={formatHotelRupee(data.folio.tax)} />
                  <Row label="Grand total" value={data.folio.grandTotalLabel} strong />
                  <Row label="Advance" value={data.folio.advanceLabel} />
                  <Row label="Remaining" value={data.folio.remainingLabel} strong />
                </div>
              </section>

              <section className="ha-surface px-5 py-5 sm:px-6">
                <h2 className="ha-display text-2xl tracking-tight">Send & PDF</h2>
                <p className="mt-1 text-sm text-[color:var(--ha-muted)]">
                  Email goes to {data.guest.email || "guest email"}. Print / Save as PDF for the
                  professional guest invoice.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || data.canDownload === false}
                    onClick={() => void printBillPdf()}
                    className="ha-btn ha-btn-accent disabled:opacity-60"
                  >
                    {busy ? "Working…" : "Print / Save PDF"}
                  </button>
                  <button
                    type="button"
                    disabled={busy || !data.canSend}
                    onClick={() => void sendBill()}
                    className="ha-btn disabled:opacity-60"
                  >
                    Send bill to guest
                  </button>
                  <button
                    type="button"
                    disabled={busy || data.canDownload === false}
                    onClick={() => void downloadBill()}
                    className="ha-btn disabled:opacity-60"
                  >
                    Download invoice
                  </button>
                </div>
                {!data.canSend && data.sendBlockedReason ? (
                  <p className="mt-3 text-xs text-amber-900">{data.sendBlockedReason}</p>
                ) : null}
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function BillGroup({
  title,
  lines,
  empty,
  hideIfEmpty,
}: {
  title: string;
  lines: StayFolioPublic["lines"];
  empty: string;
  hideIfEmpty?: boolean;
}) {
  if (hideIfEmpty && lines.length === 0) return null;
  return (
    <div className="mt-5">
      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[color:var(--ha-muted)]">
        {title}
      </p>
      {lines.length === 0 ? (
        <p className="mt-2 text-sm text-[color:var(--ha-muted)]">{empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-[color:var(--ha-line)] text-sm">
          {lines.map((line) => (
            <li key={line.id} className="flex items-start justify-between gap-3 py-2.5">
              <span className="min-w-0 text-[color:var(--ha-ink)]">{line.label}</span>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatHotelRupee(line.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[color:var(--ha-muted)]">
        {label}
      </dt>
      <dd className="mt-1.5 text-sm font-medium text-[color:var(--ha-ink)]">{value}</dd>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={`flex justify-between gap-3 ${
        strong ? "font-semibold text-[color:var(--ha-ink)]" : "text-[color:var(--ha-muted)]"
      }`}
    >
      <span>{label}</span>
      <span className="tabular-nums text-[color:var(--ha-ink)]">{value}</span>
    </div>
  );
}

function phaseLabel(phase: string) {
  if (phase === "active") return "Active stay";
  if (phase === "checked_out") return "Checked out";
  if (phase === "not_started") return "Vacant";
  return phase;
}

function formatWhen(iso: string) {
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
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
