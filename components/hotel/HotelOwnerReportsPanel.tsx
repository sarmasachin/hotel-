"use client";

import { HoKpi, HoPageHead, HoPill } from "@/components/hotel/HotelOwnerUi";
import { HotelOwnerGstReport } from "@/components/hotel/HotelOwnerGstReport";
import { downloadHotelReportCsv, printHotelReport } from "@/lib/hotel-owner-export";

type Reports = {
  occupancyPercent: number;
  roomsTotal: number;
  roomsOccupied: number;
  roomsVacant: number;
  checkInsToday: number;
  checkOutsToday: number;
  housekeepingDirty: number;
  housekeepingCleaning: number;
  housekeepingReady: number;
  pendingKitchen: number;
  kitchenReceived: number;
  kitchenPreparing: number;
  kitchenReady: number;
  roomServiceOrdersToday: number;
  roomServiceSalesTodayLabel: string;
  topItemsToday: { name: string; qty: number }[];
  folioSettledTodayCount: number;
  folioSettledTodayLabel: string;
  folioOpenRemainingLabel: string;
  asOf: string;
};

export function HotelOwnerReportsPanel({
  slug,
  reports,
  hotelName,
  onGoStays,
  onGoOrders,
}: {
  slug: string;
  reports: Reports;
  hotelName: string;
  onGoStays: () => void;
  onGoOrders: () => void;
}) {
  const hkPending = reports.housekeepingDirty + reports.housekeepingCleaning;
  return (
    <div className="space-y-5">
      <HoPageHead
        eyebrow="Live snapshot"
        title="Reports"
        detail="Occupancy, stays, kitchen, housekeeping, and money for this property."
        meta={`Updated ${formatAsOf(reports.asOf)}`}
        actions={
          <>
            <button type="button" onClick={() => downloadHotelReportCsv(reports)} className="ho-btn-ghost">
              Download CSV
            </button>
            <button type="button" onClick={() => printHotelReport(hotelName, reports)} className="ho-btn">
              Print report
            </button>
          </>
        }
      />

      <p className="ho-section-label">Property and service</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <article className="ho-card p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8b93a7]">Occupancy</p>
          <p className="mt-3 text-[30px] font-semibold leading-none tracking-tight">{reports.occupancyPercent}%</p>
          <progress
            className="ho-meter-bar mt-4"
            max={100}
            value={Math.max(0, Math.min(100, reports.occupancyPercent))}
            aria-label="Occupancy percentage"
          />
          <p className="mt-3 text-xs leading-5 text-[#8b93a7]">
            {reports.roomsOccupied} occupied · {reports.roomsVacant} vacant · {reports.roomsTotal} total
          </p>
        </article>
        <HoKpi title="Check-ins today" value={String(reports.checkInsToday)} detail={`${reports.checkOutsToday} check-out(s) today`} icon="checkin" />
        <HoKpi title="Pending kitchen" value={String(reports.pendingKitchen)} detail={`${reports.kitchenReceived} new · ${reports.kitchenPreparing} prep · ${reports.kitchenReady} ready`} icon="kitchen" />
        <HoKpi title="Room service sales" value={reports.roomServiceSalesTodayLabel} detail={`${reports.roomServiceOrdersToday} order(s) today`} icon="sales" />
      </div>

      <p className="ho-section-label">Housekeeping and folio</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <HoKpi title="Housekeeping" value={String(hkPending)} detail={`${reports.housekeepingDirty} dirty · ${reports.housekeepingCleaning} cleaning · ${reports.housekeepingReady} ready`} icon="housekeeping" />
        <HoKpi title="Folio settled" value={reports.folioSettledTodayLabel} detail={`${reports.folioSettledTodayCount} bill(s)`} icon="sales" />
        <HoKpi title="Open folio" value={reports.folioOpenRemainingLabel} detail="Active stays not yet settled" icon="folio" />
      </div>

      <section className="ho-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">What to do next</h3>
            <ul className="mt-3 space-y-3 text-sm">
              <li className="flex flex-wrap items-center gap-3">
                <HoPill tone={reports.roomsVacant > 0 ? "warn" : "ok"}>{reports.roomsVacant > 0 ? "Action" : "Clear"}</HoPill>
                <span>{reports.roomsVacant > 0 ? `${reports.roomsVacant} vacant room(s) — ready for check-in when housekeeping Ready.` : "No vacant rooms right now."}</span>
              </li>
              <li className="flex flex-wrap items-center gap-3">
                <HoPill tone={reports.pendingKitchen > 0 ? "warn" : "ok"}>{reports.pendingKitchen > 0 ? "Action" : "Clear"}</HoPill>
                <span>{reports.pendingKitchen > 0 ? `${reports.pendingKitchen} kitchen ticket(s) still open.` : "Kitchen queue is clear."}</span>
              </li>
              <li className="flex flex-wrap items-center gap-3">
                <HoPill tone={hkPending > 0 ? "warn" : "ok"}>{hkPending > 0 ? "Action" : "Clear"}</HoPill>
                <span>{hkPending > 0 ? `${hkPending} room(s) need housekeeping.` : "All rooms Ready for housekeeping."}</span>
              </li>
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onGoStays} className="ho-btn-ghost">
              Open Stays
            </button>
            <button type="button" onClick={onGoOrders} className="ho-btn">
              Open Orders
            </button>
          </div>
        </div>
      </section>

      <HotelOwnerGstReport slug={slug} hotelName={hotelName} />

      <section className="ho-card p-5">
        <h3 className="text-lg font-semibold tracking-tight">Top room-service items</h3>
        {reports.topItemsToday.length === 0 ? (
          <p className="mt-3 text-sm text-[#8b93a7]">No room-service tickets yet today.</p>
        ) : (
          <>
            <ul className="mt-4 space-y-3 lg:hidden">
              {reports.topItemsToday.map((item) => (
                <li key={item.name} className="flex items-center justify-between gap-3 rounded-xl border border-[#eceef5] px-3 py-3">
                  <p className="min-w-0 truncate font-semibold">{item.name}</p>
                  <p className="shrink-0 font-semibold tabular-nums">{item.qty}</p>
                </li>
              ))}
            </ul>
            <div className="mt-4 hidden overflow-x-auto lg:block">
              <table className="ho-table min-w-[420px]">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.topItemsToday.map((item) => (
                    <tr key={item.name}>
                      <td className="font-semibold">{item.name}</td>
                      <td className="font-semibold tabular-nums">{item.qty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function formatAsOf(iso: string) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(ms));
}
