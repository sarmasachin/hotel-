import { getStayPhase } from "@/lib/hotel-stay";

const DEMO_CHECK_IN_HOUR: Record<string, number> = {
  "204": 14,
  "205": 15,
};

type DemoStayRoom = {
  room?: string;
  stayId?: string;
  checkIn?: string;
  checkOut?: string;
  checkInAt?: string;
  checkOutAt?: string;
};

/** Rolling demo stay window so unlock/OTP stay active across calendar days. */
export function demoStayWindow(room: string, checkInHour: number) {
  const now = new Date();
  const start = new Date(now);
  start.setHours(checkInHour, 0, 0, 0);
  if (start.getTime() > now.getTime()) {
    start.setDate(start.getDate() - 1);
  }
  const end = new Date(start);
  end.setDate(end.getDate() + 2);
  end.setHours(11, 0, 0, 0);
  const fmt = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
  const stamp = `${start.getFullYear()}${String(start.getMonth() + 1).padStart(2, "0")}${String(start.getDate()).padStart(2, "0")}`;
  return {
    stayId: `stay-${room}-${stamp}`,
    checkIn: fmt.format(start).replace(",", " ·"),
    checkOut: fmt.format(end).replace(",", " ·"),
    checkInAt: start.toISOString(),
    checkOutAt: end.toISOString(),
  };
}

/** Reopen the sample hotel rooms when a saved demo stay has already ended. */
export function refreshEndedDemoStays(rooms: DemoStayRoom[] | undefined, now = Date.now()) {
  if (!Array.isArray(rooms)) return false;
  let changed = false;
  for (const room of rooms) {
    const number = room.room || "";
    const hour = DEMO_CHECK_IN_HOUR[number];
    if (!hour) continue;
    if (getStayPhase({ checkInAt: room.checkInAt || "", checkOutAt: room.checkOutAt || "" }, now) === "active") {
      continue;
    }
    Object.assign(room, demoStayWindow(number, hour));
    changed = true;
  }
  return changed;
}
