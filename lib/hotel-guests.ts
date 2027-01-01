import { listHotelBillHistory } from "@/lib/hotel-bill-history";
import { isoToDateKey, nightsBetween } from "@/lib/hotel-booking-dates";
import { listHotelSheet } from "@/lib/hotel-bookings";
import { hotels } from "@/lib/hotel-store";
import { formatHotelRupee } from "@/lib/hotel-room-view";
import { getStayPhase } from "@/lib/hotel-stay";

export type HotelGuestSegment = "vip" | "repeat" | "active" | "upcoming" | "past";

export type HotelGuestTimelineItem = {
  id: string;
  kind: "active" | "upcoming" | "bill";
  roomLabel: string;
  roomType?: string;
  date: string;
  checkInAt?: string;
  checkOutAt?: string;
  nights: number;
  amount: number;
  advance?: number;
  discount?: number;
  paymentMethod?: string;
  billId?: string;
  mealPlan?: string;
  persons?: number;
  bookingSource?: string;
  agentName?: string;
};

export type HotelGuestProfile = {
  key: string;
  name: string;
  phone: string;
  email: string;
  totalStays: number;
  totalNights: number;
  upcomingBookings: number;
  activeNow: boolean;
  totalSpent: number;
  totalSpentLabel: string;
  lastRoom: string;
  lastVisitAt: string;
  repeat: boolean;
  segment: HotelGuestSegment;
  roomsVisited: string[];
  preferredSource: string;
  history: HotelGuestTimelineItem[];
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

function parseStampMs(value: string) {
  if (!value) return 0;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
}

function deriveSegment(entry: HotelGuestProfile): HotelGuestSegment {
  if (entry.totalStays >= 3 || entry.totalSpent >= 15000) return "vip";
  if (entry.activeNow) return "active";
  if (entry.repeat) return "repeat";
  if (entry.upcomingBookings > 0) return "upcoming";
  return "past";
}

function timelineSortOrder(item: HotelGuestTimelineItem) {
  if (item.kind === "active") return 3;
  if (item.kind === "upcoming") return 2;
  return 1;
}

function computeRoomNights(checkInAt: string, checkOutAt: string) {
  const inKey = isoToDateKey(checkInAt);
  const outKey = isoToDateKey(checkOutAt);
  if (!inKey || !outKey) return 0;
  return Math.max(0, nightsBetween(inKey, outKey));
}

function billMethodLabel(bill: { settledMethod: string; splitPayments?: { method: string; amount: number }[] }) {
  if (Array.isArray(bill.splitPayments) && bill.splitPayments.length > 0) {
    return bill.splitPayments.map((p) => p.method.toUpperCase()).join(" + ");
  }
  return bill.settledMethod ? bill.settledMethod.toUpperCase() : "PAID";
}

export function listHotelGuests(slug: string, query = ""): HotelGuestProfile[] {
  const keySlug = slug.trim().toLowerCase();
  const map = new Map<string, HotelGuestProfile>();
  const sourceCounts = new Map<string, Map<string, number>>();

  const trackSource = (key: string, sourceLabel: string) => {
    const clean = sourceLabel.trim();
    if (!clean) return;
    let counts = sourceCounts.get(key);
    if (!counts) {
      counts = new Map<string, number>();
      sourceCounts.set(key, counts);
    }
    counts.set(clean, (counts.get(clean) || 0) + 1);
  };

  const upsert = (input: {
    name: string;
    phone: string;
    email: string;
    room: string;
    visitAt: string;
    spend?: number;
    nights?: number;
    addStay?: boolean;
    addUpcoming?: boolean;
    active?: boolean;
    sourceLabel?: string;
    timeline?: HotelGuestTimelineItem;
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
        totalNights: 0,
        upcomingBookings: 0,
        activeNow: false,
        totalSpent: 0,
        totalSpentLabel: "₹0",
        lastRoom: input.room,
        lastVisitAt: input.visitAt,
        repeat: false,
        segment: "past",
        roomsVisited: [],
        preferredSource: "",
        history: [],
      };
      map.set(key, existing);
    }
    if (!existing.phone && input.phone.trim()) existing.phone = input.phone.trim();
    if (!existing.email && input.email.trim()) existing.email = input.email.trim().toLowerCase();
    if (input.addStay) existing.totalStays += 1;
    if (input.nights && input.nights > 0) existing.totalNights += input.nights;
    if (input.addUpcoming) existing.upcomingBookings += 1;
    if (input.active) existing.activeNow = true;
    if (input.spend && input.spend > 0) existing.totalSpent += Math.round(input.spend);
    if (input.room && !existing.roomsVisited.includes(input.room)) {
      existing.roomsVisited.push(input.room);
    }
    if (input.visitAt && (!existing.lastVisitAt || parseStampMs(input.visitAt) >= parseStampMs(existing.lastVisitAt))) {
      existing.lastVisitAt = input.visitAt;
      existing.lastRoom = input.room;
    }
    if (input.sourceLabel) trackSource(key, input.sourceLabel);
    if (input.timeline) existing.history.push(input.timeline);
  };

  const settledStayIds = new Set<string>();
  for (const bill of listHotelBillHistory(keySlug, { limit: 500 })) {
    if (bill.stayId) settledStayIds.add(bill.stayId);
    const visitAt = bill.settledAt || bill.checkOutAt;
    upsert({
      name: bill.guestName,
      phone: bill.guestPhone,
      email: bill.guestEmail,
      room: bill.roomLabel,
      visitAt,
      spend: bill.grandTotal,
      nights: bill.nights || 0,
      addStay: true,
      timeline: {
        id: `bill:${bill.billId}`,
        kind: "bill",
        roomLabel: bill.roomLabel,
        roomType: bill.roomType || undefined,
        date: visitAt,
        checkInAt: bill.checkInAt,
        checkOutAt: bill.checkOutAt,
        nights: bill.nights || 0,
        amount: Math.round(bill.grandTotal || 0),
        advance: Math.round(bill.advance || 0),
        discount: Math.round(bill.discount || 0),
        paymentMethod: billMethodLabel(bill),
        billId: bill.billId,
      },
    });
  }

  const property = hotels()[keySlug];
  if (property) {
    const now = Date.now();
    for (const room of property.rooms) {
      if (getStayPhase(room, now) === "active") {
        const isNewStay = !settledStayIds.has(room.stayId);
        const nights = computeRoomNights(room.checkInAt, room.checkOutAt);
        upsert({
          name: room.guestName,
          phone: room.guestPhone,
          email: room.guestEmail,
          room: room.roomLabel,
          visitAt: room.checkInAt,
          nights: isNewStay ? nights : 0,
          addStay: isNewStay,
          active: true,
          timeline: {
            id: `active:${room.stayId || room.roomToken}`,
            kind: "active",
            roomLabel: room.roomLabel,
            roomType: room.roomType || undefined,
            date: room.checkInAt,
            checkInAt: room.checkInAt,
            checkOutAt: room.checkOutAt,
            nights,
            amount: 0,
            persons: Array.isArray(room.stayGuests) ? room.stayGuests.length : 0,
          },
        });
      }
    }
  }

  const sheet = listHotelSheet(keySlug);
  if (sheet) {
    for (const booking of sheet.bookings) {
      const nights = Math.max(0, nightsBetween(booking.checkIn, booking.checkOut));
      const estimatedTotal = booking.manualRate > 0 ? booking.manualRate * Math.max(1, nights) : 0;
      const sourceLabel = booking.bookingSource === "travel_agent" ? "Travel agent" : "Direct";
      upsert({
        name: booking.guestName,
        phone: booking.guestPhone,
        email: booking.guestEmail || "",
        room: booking.roomLabel,
        visitAt: booking.checkIn,
        nights,
        addUpcoming: true,
        sourceLabel,
        timeline: {
          id: `booking:${booking.id}`,
          kind: "upcoming",
          roomLabel: booking.roomLabel,
          date: booking.checkIn,
          checkInAt: booking.checkIn,
          checkOutAt: booking.checkOut,
          nights,
          amount: estimatedTotal,
          advance: Math.round(booking.advance || 0),
          mealPlan: booking.mealPlan || undefined,
          persons: booking.persons || 1,
          bookingSource: sourceLabel,
          agentName: booking.agentName || undefined,
        },
      });
    }
  }

  const needle = query.trim().toLowerCase();
  return [...map.values()]
    .map((entry) => {
      const repeat = entry.totalStays >= 2;
      const counts = sourceCounts.get(entry.key);
      let preferredSource = "";
      let topCount = 0;
      if (counts) {
        for (const [label, count] of counts.entries()) {
          if (count > topCount) {
            preferredSource = label;
            topCount = count;
          }
        }
      }
      const sortedHistory = [...entry.history].sort(
        (a, b) => timelineSortOrder(b) - timelineSortOrder(a) || parseStampMs(b.date) - parseStampMs(a.date),
      );
      const next: HotelGuestProfile = {
        ...entry,
        repeat,
        totalSpentLabel: formatHotelRupee(entry.totalSpent),
        preferredSource,
        history: sortedHistory.slice(0, 30),
        segment: "past",
      };
      next.segment = deriveSegment(next);
      return next;
    })
    .filter((entry) => {
      if (!needle) return true;
      return [entry.name, entry.phone, entry.email, entry.lastRoom, ...entry.roomsVisited]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    })
    .sort(
      (a, b) =>
        Number(b.activeNow) - Number(a.activeNow) ||
        b.totalStays - a.totalStays ||
        b.totalSpent - a.totalSpent ||
        parseStampMs(b.lastVisitAt) - parseStampMs(a.lastVisitAt),
    );
}
