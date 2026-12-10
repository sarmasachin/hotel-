"use client";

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
  reports,
  onGoStays,
  onGoOrders,
}: {
  reports: Reports;
  onGoStays: () => void;
  onGoOrders: () => void;
}) {
  return (
    <div className="mt-6 space-y-5">
      <section className="ha-surface px-5 py-5 sm:px-6">
        <h2 className="ha-display text-2xl tracking-tight">Reports</h2>
        <p className="mt-1 text-sm text-[color:var(--ha-muted)]">
          Live property snapshot — occupancy, stays, kitchen, and money.
        </p>
        <p className="mt-2 text-xs text-[color:var(--ha-muted)]">Updated {formatAsOf(reports.asOf)}</p>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          title="Occupancy"
          value={`${reports.occupancyPercent}%`}
          detail={`${reports.roomsOccupied} occupied · ${reports.roomsVacant} vacant · ${reports.roomsTotal} total`}
        />
        <Stat
          title="Check-ins today"
          value={String(reports.checkInsToday)}
          detail={`${reports.checkOutsToday} check-out(s) today`}
        />
        <Stat
          title="Pending kitchen"
          value={String(reports.pendingKitchen)}
          detail={`${reports.kitchenReceived} new · ${reports.kitchenPreparing} prep · ${reports.kitchenReady} ready`}
        />
        <Stat
          title="RS sales today"
          value={reports.roomServiceSalesTodayLabel}
          detail={`${reports.roomServiceOrdersToday} order(s)`}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Stat
          title="Housekeeping"
          value={String(reports.housekeepingDirty + reports.housekeepingCleaning)}
          detail={`${reports.housekeepingDirty} dirty · ${reports.housekeepingCleaning} cleaning · ${reports.housekeepingReady} ready`}
        />
        <Stat
          title="Folio settled"
          value={reports.folioSettledTodayLabel}
          detail={`${reports.folioSettledTodayCount} bill(s)`}
        />
        <Stat
          title="Open folio"
          value={reports.folioOpenRemainingLabel}
          detail="Active stays not yet settled"
        />
      </div>

      <section className="ha-surface px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="ha-display text-xl tracking-tight">What to do next</h3>
            <ul className="mt-3 space-y-2 text-sm text-[color:var(--ha-ink)]">
              <li>
                {reports.roomsVacant > 0
                  ? `${reports.roomsVacant} vacant room(s) — ready for check-in when housekeeping Ready.`
                  : "No vacant rooms right now."}
              </li>
              <li>
                {reports.pendingKitchen > 0
                  ? `${reports.pendingKitchen} kitchen ticket(s) still open.`
                  : "Kitchen queue is clear."}
              </li>
              <li>
                {reports.housekeepingDirty + reports.housekeepingCleaning > 0
                  ? `${reports.housekeepingDirty + reports.housekeepingCleaning} room(s) need housekeeping.`
                  : "All rooms Ready for housekeeping."}
              </li>
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onGoStays} className="ha-btn">
              Open Stays
            </button>
            <button type="button" onClick={onGoOrders} className="ha-btn ha-btn-accent">
              Open Orders
            </button>
          </div>
        </div>
      </section>

      <section className="ha-surface px-5 py-5 sm:px-6">
        <h3 className="ha-display text-xl tracking-tight">Top room-service items</h3>
        {reports.topItemsToday.length === 0 ? (
          <p className="mt-3 text-sm text-[color:var(--ha-muted)]">No room-service tickets yet today.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[color:var(--ha-line)] text-sm">
            {reports.topItemsToday.map((item) => (
              <li key={item.name} className="flex justify-between gap-3 py-2.5">
                <span>{item.name}</span>
                <span className="font-semibold tabular-nums">{item.qty}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <div className="ha-stat">
      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[color:var(--ha-muted)]">
        {title}
      </p>
      <p className="ha-display mt-2 text-[1.85rem] leading-none tracking-tight">{value}</p>
      <p className="mt-2 text-xs leading-5 text-[color:var(--ha-muted)]">{detail}</p>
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
