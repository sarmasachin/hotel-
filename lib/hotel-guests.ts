import { listHotelBillHistory } from "@/lib/hotel-bill-history";
import { listHotelSheet } from "@/lib/hotel-bookings";
import { hotels } from "@/lib/hotel-store";
import { formatHotelRupee } from "@/lib/hotel-room-view";
import { getStayPhase } from "@/lib/hotel-stay";

export type HotelGuestProfile = {
  key: string;
  name: string;
  phone: string;
  email: string;
  totalStays: number;
  upcomingBookings: number;
  activeNow: boolean;
  totalSpent: number;
  totalSpentLabel: string;
  lastRoom: string;
  lastVisitAt: string;
  repeat: boolean;
};

function phoneDigits(raw?: string | null) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  return digits.slice(-10);
}

function guestKey(phone: string, email: string, name: string) {
  const p = phoneDigits(phone);
  if (p.length === 10) return `p:${p}`;
  const e = email.trim().toLowerCase();
  if (e && e.includes("@")) return `e:${e}`;
  return `n:${name.trim().toLowerCase()}`;
}

export function listHotelGuests(slug: string, query = ""): HotelGuestProfile[] {
  const keySlug = slug.trim().toLowerCase();
  const map = new Map<string, HotelGuestProfile>();

  const upsert = (input: {
    name: string;
    phone: string;
    email: string;
    room: string;
    visitAt: string;
    spend?: number;
    addStay?: boolean;
    addUpcoming?: boolean;
    active?: boolean;
  }) => {
    const cleanName = (input.name || "").trim();
    if (!cleanName || cleanName.toLowerCase() === "vacant") return;
    const key = guestKey(input.phone, input.email, cleanName);
    let existing = map.get(key);
    if (!existing) {
      existing = {
        key,
        name: cleanName,
        phone: input.phone.trim(),
        email: input.email.trim().toLowerCase(),
        totalStays: 0,
        upcomingBookings: 0,
        activeNow: false,
        totalSpent: 0,
        totalSpentLabel: "₹0",
        lastRoom: input.room,
        lastVisitAt: input.visitAt,
        repeat: false,
      };
      map.set(key, existing);
    }
    if (!existing.phone && input.phone.trim()) existing.phone = input.phone.trim();
    if (!existing.email && input.email.trim()) existing.email = input.email.trim().toLowerCase();
    if (input.addStay) existing.totalStays += 1;
    if (input.addUpcoming) existing.upcomingBookings += 1;
    if (input.active) existing.activeNow = true;
    if (input.spend && input.spend > 0) existing.totalSpent += Math.round(input.spend);
    if (input.visitAt && (!existing.lastVisitAt || input.visitAt > existing.lastVisitAt)) {
      existing.lastVisitAt = input.visitAt;
      existing.lastRoom = input.room;
    }
  };

  const settledStayIds = new Set<string>();
  for (const bill of listHotelBillHistory(keySlug, { limit: 500 })) {
    if (bill.stayId) settledStayIds.add(bill.stayId);
    upsert({
      name: bill.guestName,
      phone: bill.guestPhone,
      email: bill.guestEmail,
      room: bill.roomLabel,
      visitAt: bill.settledAt || bill.checkOutAt,
      spend: bill.grandTotal,
      addStay: true,
    });
  }

  const property = hotels()[keySlug];
  if (property) {
    const now = Date.now();
    for (const room of property.rooms) {
      if (getStayPhase(room, now) === "active") {
        upsert({
          name: room.guestName,
          phone: room.guestPhone,
          email: room.guestEmail,
          room: room.roomLabel,
          visitAt: room.checkInAt,
          addStay: !settledStayIds.has(room.stayId),
          active: true,
        });
      }
    }
  }

  const sheet = listHotelSheet(keySlug);
  if (sheet) {
    for (const booking of sheet.bookings) {
      upsert({
        name: booking.guestName,
        phone: booking.guestPhone,
        email: booking.guestEmail || "",
        room: booking.roomLabel,
        visitAt: booking.checkIn,
        addUpcoming: true,
      });
    }
  }

  const needle = query.trim().toLowerCase();
  return [...map.values()]
    .map((entry) => ({
      ...entry,
      totalSpentLabel: formatHotelRupee(entry.totalSpent),
      repeat: entry.totalStays >= 2,
    }))
    .filter((entry) => {
      if (!needle) return true;
      return [entry.name, entry.phone, entry.email, entry.lastRoom].join(" ").toLowerCase().includes(needle);
    })
    .sort((a, b) => b.totalStays - a.totalStays || b.totalSpent - a.totalSpent || b.lastVisitAt.localeCompare(a.lastVisitAt));
}
