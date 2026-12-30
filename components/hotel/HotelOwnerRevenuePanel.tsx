"use client";

export type HotelRoomRevenue = {
  activeStays: number;
  activeBillTotalLabel: string;
  openRemainingLabel: string;
  settledTodayCount: number;
  settledTodayLabel: string;
  rooms: {
    roomLabel: string;
    guestNameMasked: string;
    grandTotalLabel: string;
    remainingLabel: string;
  }[];
};

export function HotelOwnerRevenuePanel({ revenue }: { revenue: HotelRoomRevenue }) {
  return (
    <section className="ho-card p-5">
      <h2 className="text-lg font-semibold tracking-tight">Room revenue</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Live stay bills only. Past weeks are not estimated.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-[#f7f8fc] px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8b93a7]">Active stay bills</p>
          <p className="mt-1 text-xl font-semibold">{revenue.activeBillTotalLabel}</p>
          <p className="mt-1 text-xs text-[#8b93a7]">{revenue.activeStays} occupied room(s)</p>
        </div>
        <div className="rounded-2xl bg-[#f7f8fc] px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8b93a7]">Open remaining</p>
          <p className="mt-1 text-xl font-semibold">{revenue.openRemainingLabel}</p>
        </div>
        <div className="rounded-2xl bg-[#f7f8fc] px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8b93a7]">Settled today</p>
          <p className="mt-1 text-xl font-semibold">{revenue.settledTodayLabel}</p>
          <p className="mt-1 text-xs text-[#8b93a7]">{revenue.settledTodayCount} bill(s)</p>
        </div>
      </div>
      {revenue.rooms.length === 0 ? (
        <p className="mt-4 text-sm text-[#8b93a7]">No active stay bill right now.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {revenue.rooms.map((room) => (
            <li key={room.roomLabel} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#eceef5] px-3 py-3 text-sm">
              <span className="font-semibold">
                {room.roomLabel} · {room.guestNameMasked}
              </span>
              <span>
                {room.grandTotalLabel} · left {room.remainingLabel}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
