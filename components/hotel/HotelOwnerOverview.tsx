"use client";

type Summary = {
  hotel: { name: string; reception: string };
  rooms: {
    total: number;
    active: number;
    ended: number;
    dirty: number;
    cleaning: number;
    ready: number;
    vacant?: number;
    occupancyPercent?: number;
    checkInsToday?: number;
    checkOutsToday?: number;
  };
  orders: {
    open: number;
    received: number;
    preparing: number;
    ready: number;
    todayCount: number;
    todaySalesLabel: string;
    topItems: { name: string; qty: number }[];
  };
  folio?: {
    settledTodayCount: number;
    settledTodayLabel: string;
    openRemainingLabel: string;
  };
};

export function HotelOwnerOverview({
  summary,
  onGoStays,
  onGoRooms,
  onGoOrders,
  onGoReports,
}: {
  summary: Summary;
  onGoStays: () => void;
  onGoRooms: () => void;
  onGoOrders: () => void;
  onGoReports?: () => void;
}) {
  const vacant = summary.rooms.vacant ?? summary.rooms.ended;
  const occupancy = summary.rooms.occupancyPercent ?? 0;
  const hkPending = summary.rooms.dirty + summary.rooms.cleaning;

  return (
    <div className="mt-6 space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Stat
          title="Occupancy"
          value={`${occupancy}%`}
          detail={`${summary.rooms.active} occupied · ${vacant} vacant · ${summary.rooms.total} total`}
        />
        <Stat
          title="Today stays"
          value={String(summary.rooms.checkInsToday ?? 0)}
          detail={`${summary.rooms.checkInsToday ?? 0} check-in · ${summary.rooms.checkOutsToday ?? 0} check-out`}
        />
        <Stat
          title="Housekeeping"
          value={String(hkPending)}
          detail={`${summary.rooms.dirty} dirty · ${summary.rooms.cleaning} cleaning · ${summary.rooms.ready} ready`}
        />
        <Stat
          title="Open kitchen"
          value={String(summary.orders.open)}
          detail={`${summary.orders.received} new · ${summary.orders.ready} ready`}
        />
        <Stat
          title="Room service today"
          value={summary.orders.todaySalesLabel}
          detail={`${summary.orders.todayCount} orders`}
        />
        <Stat
          title="Folio settled"
          value={summary.folio?.settledTodayLabel || "₹0"}
          detail={`${summary.folio?.settledTodayCount || 0} bill(s) · open ${summary.folio?.openRemainingLabel || "₹0"}`}
        />
      </div>

      <section className="ha-surface px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="ha-display text-2xl tracking-tight">Needs attention</h2>
            <p className="mt-1 text-sm text-[color:var(--ha-muted)]">
              Desk actions that keep the property moving.
            </p>
          </div>
        </div>
        <ul className="mt-4 space-y-2.5 text-sm text-[color:var(--ha-ink)]">
          <Attention
            text={
              hkPending > 0
                ? `${hkPending} room(s) need housekeeping before check-in`
                : "All rooms Ready for housekeeping"
            }
            action="Open Stays"
            onClick={onGoStays}
          />
          <Attention
            text={
              vacant > 0
                ? `${vacant} room(s) vacant — check in guest (save OTP email)`
                : "All rooms have active stays"
            }
            action="Open Stays"
            onClick={onGoStays}
          />
          {onGoReports ? (
            <Attention
              text={`Occupancy ${occupancy}% · today ${summary.rooms.checkInsToday ?? 0} in / ${summary.rooms.checkOutsToday ?? 0} out`}
              action="Open Reports"
              onClick={onGoReports}
            />
          ) : null}
          <Attention
            text={`${summary.rooms.total} room(s) on property — add type, edit, or delete vacant`}
            action="Open Rooms"
            onClick={onGoRooms}
          />
          <Attention
            text={
              summary.orders.open > 0
                ? `${summary.orders.open} room-service order(s) in kitchen`
                : "No open room-service orders"
            }
            action="Open Orders"
            onClick={onGoOrders}
          />
        </ul>
      </section>

      <section className="ha-surface px-5 py-5 sm:px-6">
        <h2 className="ha-display text-2xl tracking-tight">Top items today</h2>
        {summary.orders.topItems.length === 0 ? (
          <p className="mt-3 text-sm text-[color:var(--ha-muted)]">No room-service tickets yet today.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[color:var(--ha-line)] text-sm">
            {summary.orders.topItems.map((item) => (
              <li key={item.name} className="flex justify-between gap-3 py-2.5">
                <span>{item.name}</span>
                <span className="font-semibold tabular-nums">{item.qty}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-[color:var(--ha-muted)]">Reception: {summary.hotel.reception}</p>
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

function Attention({
  text,
  action,
  onClick,
}: {
  text: string;
  action: string;
  onClick: () => void;
}) {
  return (
    <li className="ha-row">
      <span className="min-w-0 flex-1 leading-5">{text}</span>
      <button type="button" onClick={onClick} className="ha-btn shrink-0">
        {action}
      </button>
    </li>
  );
}
