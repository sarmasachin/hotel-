"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { startClientPoll } from "@/lib/client-poll";
import Link from "next/link";
import { frontDeskHref, loginHref } from "@/lib/paths";
import { staffCanOpenBoardSlug, staffHomeForUser } from "@/lib/staff-route-access";
import { formatHotelRupee } from "@/lib/demo-hotel";
import type { StayGuest } from "@/lib/demo-hotel";
import type { StayFolioPublic } from "@/lib/hotel-folio";
import { printHotelHtml } from "@/lib/hotel-print";
import {
  BillGroup,
  billStatusLabel,
  fetchStaffGet,
  formatWhen,
  Item,
  phaseLabel,
  readBrowserCookie,
  Row,
} from "@/components/hotel/GuestBillPageParts";
import { friendlyAppError, friendlyFetchError, safeReadJson } from "@/lib/app-error";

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
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const sessionRes = await fetchStaffGet("/api/staff/session");
    const session = (await sessionRes.json().catch(() => null)) as {
      ok?: boolean;
      user?: { role?: string; slug?: string; venue?: string; hotelSlugs?: string[] };
    } | null;
    if (!sessionRes.ok || !session?.user) {
      router.replace(`${loginHref()}?venue=hotel`);
      return;
    }
    if (!staffCanOpenBoardSlug("front-desk", session.user, slug)) {
      router.replace(staffHomeForUser(session.user));
      return;
    }

    const res = await fetchStaffGet(
      `/api/front-desk/guest-bill?slug=${encodeURIComponent(slug)}&token=${encodeURIComponent(token)}`,
    );
    if (res.status === 401) {
      router.replace(`${loginHref()}?venue=hotel`);
      return;
    }
    const json = (await res.json().catch(() => null)) as (Payload & { ok?: boolean; error?: string }) | null;
    if (!res.ok || !json?.ok) {
      setError(json?.error || "Could not load guest bill.");
      setData(null);
      setReady(true);
      return;
    }
    setData(json);
    setError("");
    setReady(true);
  }, [router, slug, token]);

  useEffect(() => startClientPoll(load), [load]);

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
      const json = await safeReadJson<{ mailed?: boolean;
        emailedTo?: string; }>(res);
      if (!res.ok || !json?.ok) {
        setError(friendlyAppError(json?.error, undefined, "Couldn't send bill."));
        return;
      }
      setNotice(
        json.mailed
          ? `Bill sent to ${json.emailedTo}.`
          : `Bill queued for ${json.emailedTo} (Gmail not configured — logged on server).`,
      );
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  async function fetchBillHtml() {
    const res = await fetchStaffGet(
      `/api/front-desk/guest-bill?slug=${encodeURIComponent(slug)}&token=${encodeURIComponent(
        token,
      )}&format=download`,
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
      setError(err instanceof Error ? err.message : "No internet connection. Please check your connection and try again.");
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
      if (!printHotelHtml(html)) {
        setError("Could not open the bill print view.");
        return;
      }
      setNotice("Print dialog opened — choose Save as PDF for the guest copy.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No internet connection. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <div className="hotel-front-desk min-h-dvh" />;

  return (
    <div className="hotel-front-desk fd-bill">
      <div className="fd-bill-shell">
        <header className="fd-bill-hero">
          <div>
            <p className="fd-eyebrow">{data?.hotel.name || "Guest bill"}</p>
            <h1>{data?.room.roomLabel || "Room"}</h1>
            <p className="fd-lead">
              {data ? `${data.guest.name} · ${phaseLabel(data.stayPhase)}` : "Guest stay bill"}
            </p>
          </div>
          <Link href={frontDeskHref(slug)} className="fd-btn-ghost">
            Back
          </Link>
        </header>

        {error ? <p className="fd-notice fd-notice-error">{error}</p> : null}
        {notice ? <p className="fd-notice fd-notice-ok">{notice}</p> : null}

        {!data ? null : (
          <div className="fd-bill-grid">
            <div className="fd-bill-col">
              <section className="fd-card px-5 py-5">
                <h2>Guest</h2>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Item label="Name" value={data.guest.name} />
                  <Item label="Mobile" value={data.guest.phone || "—"} />
                  <Item label="Email" value={data.guest.email || "—"} />
                  <Item label="Stay phase" value={phaseLabel(data.stayPhase)} />
                </dl>
                {data.party.length > 0 ? (
                  <div className="mt-5 border-t border-[#eceef5] pt-4">
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[#8b93a7]">
                      Party
                    </p>
                    <ul className="mt-2 space-y-1.5 text-sm">
                      {data.party.map((guest) => (
                        <li key={guest.id}>
                          {guest.name} · {guest.age} · {guest.kind === "child" ? "Child" : "Adult"}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </section>

              <section className="fd-card px-5 py-5">
                <h2>Stay</h2>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Item label="Room" value={`${data.room.roomLabel} · ${data.room.roomType}`} />
                  <Item label="Stay ID" value={data.room.stayId} />
                  <Item label="Check-in" value={formatWhen(data.room.checkInAt)} />
                  <Item label="Check-out" value={formatWhen(data.room.checkOutAt)} />
                  <Item label="Housekeeping" value={data.room.housekeeping} />
                  <Item
                    label="Bill status"
                    value={billStatusLabel(data.folio, data.stayPhase)}
                  />
                </dl>
              </section>
            </div>

            <div className="fd-bill-col">
              <section className="fd-card px-5 py-5">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2>Bill</h2>
                    <p className="mt-1 text-sm text-[#8b93a7]">
                      Room + food + extras · GST {data.folio.taxPercent}%
                    </p>
                  </div>
                  <p className="fd-bill-total">{data.folio.grandTotalLabel}</p>
                </div>

                <BillGroup title="Room" lines={groups.room} empty="No room charge" />
                <BillGroup
                  title="Food / room service"
                  lines={groups.food}
                  empty="No food orders on this stay yet"
                />
                <BillGroup title="Extras" lines={groups.extra} empty="No extras" hideIfEmpty />

                <div className="mt-5 space-y-2 border-t border-[#eceef5] pt-4 text-sm">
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

              <section className="fd-card px-5 py-5">
                <h2>Send & PDF</h2>
                <p className="mt-1 text-sm text-[#8b93a7]">
                  Email goes to {data.guest.email || "guest email"}. Print / Save as PDF for the
                  guest invoice.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || data.canDownload === false}
                    onClick={() => void printBillPdf()}
                    className="fd-btn disabled:opacity-60"
                  >
                    {busy ? "Working…" : "Print / Save PDF"}
                  </button>
                  <button
                    type="button"
                    disabled={busy || !data.canSend}
                    onClick={() => void sendBill()}
                    className="fd-btn-ghost disabled:opacity-60"
                  >
                    Send bill to guest
                  </button>
                  <button
                    type="button"
                    disabled={busy || data.canDownload === false}
                    onClick={() => void downloadBill()}
                    className="fd-btn-ghost disabled:opacity-60"
                  >
                    Download invoice
                  </button>
                </div>
                {!data.canSend && data.sendBlockedReason ? (
                  <p className="mt-3 text-xs text-[#c48412]">{data.sendBlockedReason}</p>
                ) : null}
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
